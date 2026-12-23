import { isIP } from "node:net";
import { getReviewStore, ReviewStorageUnavailable, takeReviewRateLimit } from "@/lib/reviews";
import { reviewSchema } from "@/lib/review-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const MAX_BYTES = 8192;

function failure(message: string, status: number, extra: Record<string, string> = {}, code?: string) {
  return Response.json({ error: message, ...(code ? { code } : {}) }, { status, headers: { ...headers, ...extra } });
}

function storageFailure(error: unknown) {
  return failure(
    error instanceof ReviewStorageUnavailable && error.code === "REVIEWS_STORAGE_NOT_CONFIGURED"
      ? "Customer reviews are currently unavailable. Please try again later."
      : "Customer reviews are temporarily unavailable. Please try again later.",
    503,
    {},
    error instanceof ReviewStorageUnavailable ? error.code : "REVIEWS_STORAGE_UNAVAILABLE",
  );
}

export async function GET() {
  try {
    const store = await getReviewStore();
    return Response.json({ reviews: await store.list() }, { headers });
  } catch (error) { return storageFailure(error); }
}

async function readBody(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_BYTES) throw new Error("BODY_TOO_LARGE");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}

function clientKey(request: Request) {
  // Only trust forwarded addresses when a configured ingress supplies them.
  if (process.env.VERCEL === "1" || process.env.REVIEWS_TRUST_PROXY === "1") {
    const value = (request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip") || "").trim();
    if (isIP(value)) return value;
  }
  return "direct-server";
}

function isSameOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const internalUrl = new URL(request.url);
    // Next may use an internal hostname in request.url. Host identifies the
    // browser-facing authority, including its port, for direct Node servers.
    let host = request.headers.get("host") || internalUrl.host;
    let protocol = internalUrl.protocol;
    if (process.env.VERCEL === "1" || process.env.REVIEWS_TRUST_PROXY === "1") {
      host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || host;
      const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      if (forwardedProtocol) protocol = `${forwardedProtocol}:`;
    }
    if (!host || /[\s/?#@\\]/.test(host) || !["http:", "https:"].includes(protocol)) return false;
    return origin === new URL(`${protocol}//${host}`).origin;
  } catch { return false; }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return failure("Please submit your review from this website.", 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return failure("Please submit a valid review form.", 400);
  }
  let body: unknown;
  try { body = await readBody(request); }
  catch (error) {
    return failure(error instanceof Error && error.message === "BODY_TOO_LARGE"
      ? "Your review is too long. Please keep it within 1,500 characters."
      : "Please submit a valid review form.", error instanceof Error && error.message === "BODY_TOO_LARGE" ? 413 : 400);
  }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Please check the review form.", fields: parsed.error.flatten().fieldErrors }, { status: 400, headers });
  }
  if (parsed.data.website) return failure("Please submit a valid review form.", 400);
  try {
    const store = await getReviewStore();
    const limit = takeReviewRateLimit(clientKey(request));
    if (!limit.allowed) return failure("You have submitted several reviews recently. Please try again later.", 429, { "Retry-After": String(limit.retryAfter) });
    const review = await store.add(parsed.data);
    return Response.json({ review }, { status: 201, headers });
  } catch (error) { return storageFailure(error); }
}
