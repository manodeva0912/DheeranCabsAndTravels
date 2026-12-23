import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { reviewSchema, type PublishedReview, type ReviewSubmission } from "./review-validation";

export type ReviewStore = {
  list(): Promise<PublishedReview[]>;
  add(input: ReviewSubmission): Promise<PublishedReview>;
  close(): Promise<void>;
};

export class ReviewStorageUnavailable extends Error {
  constructor(public readonly code = "REVIEWS_STORAGE_UNAVAILABLE") {
    super("Customer reviews are temporarily unavailable. Please try again later.");
    this.name = "ReviewStorageUnavailable";
  }
}

function reviewFrom(input: ReviewSubmission): PublishedReview {
  const parsed = reviewSchema.parse(input);
  if (parsed.website) throw new Error("Invalid review submission.");
  return {
    id: randomUUID(),
    name: parsed.name,
    rating: parsed.rating,
    message: parsed.message.replace(/\r\n?/g, "\n"),
    createdAt: new Date().toISOString(),
  };
}

/** File-backed SQLite for one persistent Node server. No names, IPs or reviews are logged. */
export function createSqliteReviewStore(filename: string): ReviewStore {
  if (filename === ":memory:") throw new ReviewStorageUnavailable();
  const absolutePath = resolve(filename);
  mkdirSync(dirname(absolutePath), { recursive: true });
  const database = new DatabaseSync(absolutePath, { timeout: 5000 });
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS customer_reviews (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 80),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      message TEXT NOT NULL CHECK(length(message) BETWEEN 10 AND 1500),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS customer_reviews_created_at
      ON customer_reviews(created_at DESC);
  `);
  const insert = database.prepare(
    "INSERT INTO customer_reviews (id, name, rating, message, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  const select = database.prepare(
    'SELECT id, name, rating, message, created_at AS "createdAt" FROM customer_reviews ORDER BY created_at DESC, rowid DESC LIMIT 30',
  );
  return {
    async list() {
      return select.all().map((row) => ({
        id: String(row.id),
        name: String(row.name),
        rating: Number(row.rating),
        message: String(row.message),
        createdAt: String(row.createdAt),
      }));
    },
    async add(input) {
      const review = reviewFrom(input);
      insert.run(review.id, review.name, review.rating, review.message, review.createdAt);
      return review;
    },
    async close() { database.close(); },
  };
}

async function createPostgresReviewStore(connectionString: string): Promise<ReviewStore> {
  const pool = new Pool({
    connectionString,
    max: 3,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    query_timeout: 10000,
  });
  // Idle connection errors must not crash the server or expose connection details.
  pool.on("error", () => {});
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize first-run setup across concurrent serverless instances.
      await client.query("SELECT pg_advisory_xact_lock(16772, 72947)");
      await client.query(`
        CREATE TABLE IF NOT EXISTS customer_reviews (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL CHECK(char_length(name) BETWEEN 2 AND 80),
          rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
          message TEXT NOT NULL CHECK(char_length(message) BETWEEN 10 AND 1500),
          created_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IF NOT EXISTS customer_reviews_created_at
          ON customer_reviews(created_at DESC);
      `);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  } catch (error) {
    await pool.end();
    throw error;
  }
  return {
    async list() {
      const { rows } = await pool.query(
        'SELECT id, name, rating, message, created_at AS "createdAt" FROM customer_reviews ORDER BY created_at DESC, id DESC LIMIT 30',
      );
      return rows.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        rating: Number(row.rating),
        message: String(row.message),
        createdAt: new Date(row.createdAt).toISOString(),
      }));
    },
    async add(input) {
      const review = reviewFrom(input);
      await pool.query(
        "INSERT INTO customer_reviews (id, name, rating, message, created_at) VALUES ($1, $2, $3, $4, $5)",
        [review.id, review.name, review.rating, review.message, review.createdAt],
      );
      return review;
    },
    async close() { await pool.end(); },
  };
}

type RateWindow = { count: number; expiresAt: number };
type ReviewRuntime = {
  store?: { key: string; promise: Promise<ReviewStore> };
  rateWindows: Map<string, RateWindow>;
};
const globals = globalThis as typeof globalThis & { __dheeranReviewRuntime?: ReviewRuntime };
const state: ReviewRuntime = globals.__dheeranReviewRuntime ??= { rateWindows: new Map() };

export async function getReviewStore(): Promise<ReviewStore> {
  const connectionString = process.env.DATABASE_URL?.trim();
  // Vercel's local filesystem does not provide durable, shared review storage.
  if (process.env.VERCEL === "1" && !connectionString) {
    throw new ReviewStorageUnavailable("REVIEWS_STORAGE_NOT_CONFIGURED");
  }
  const filename = process.env.REVIEWS_DB_PATH || resolve(process.cwd(), "data", "reviews.sqlite");
  const key = connectionString ? `postgres:${connectionString}` : `sqlite:${resolve(filename)}`;
  if (state.store?.key === key) return state.store.promise;
  if (state.store) await (await state.store.promise).close();
  const promise = Promise.resolve().then(() =>
    connectionString ? createPostgresReviewStore(connectionString) : createSqliteReviewStore(filename),
  );
  state.store = { key, promise };
  try { return await promise; }
  catch (error) {
    if (state.store?.promise === promise) state.store = undefined;
    throw error;
  }
}

/** Three accepted submission attempts per hour, with bounded in-memory bookkeeping. */
export function takeReviewRateLimit(client: string, now = Date.now()) {
  const windows = state.rateWindows;
  for (const [key, value] of windows) {
    if (value.expiresAt <= now) windows.delete(key);
  }
  let window = windows.get(client);
  if (!window) {
    if (windows.size >= 2048) return { allowed: false, retryAfter: 60 };
    window = { count: 0, expiresAt: now + 60 * 60 * 1000 };
    windows.set(client, window);
  }
  if (window.count >= 3) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((window.expiresAt - now) / 1000)) };
  }
  window.count += 1;
  return { allowed: true, retryAfter: 0 };
}

/** Close handles during controlled shutdown or isolated storage tests. */
export async function closeReviewStore() {
  const existing = state.store;
  state.store = undefined;
  state.rateWindows.clear();
  if (existing) await (await existing.promise).close();
}
