/** Server-only adapters: import this module only from route handlers. */
import { z } from "zod";
import type { PlaceSelection, RouteRequest, RouteResult } from "@/lib/maps";
import { forJourney } from "@/lib/maps";

export class MapProviderError extends Error {
  constructor(message: string, public code: string, public status = 502, public retryAfter?: number) {
    super(message);
    this.name = "MapProviderError";
  }
}

const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
}).strict();

export const routeRequestSchema = z.object({
  pickup: coordinatesSchema,
  drop: coordinatesSchema,
  roundTrip: z.boolean().optional().default(false),
}).strict().refine((request) =>
  Math.abs(request.pickup.latitude - request.drop.latitude) > 0.00001 ||
  Math.abs(request.pickup.longitude - request.drop.longitude) > 0.00001,
  { message: "Choose different pickup and drop locations." },
);

type CacheEntry<T> = { value: T; expires: number };
const placeCache = new Map<string, CacheEntry<PlaceSelection[]>>();
const routeCache = new Map<string, CacheEntry<RouteResult>>();
const pending = new Map<string, Promise<unknown>>();
const rateWindows = new Map<string, { count: number; expires: number }>();
const demoNextRequest = new Map<string, number>();
const PLACE_TTL = 5 * 60_000;
const ROUTE_TTL = 15 * 60_000;
const MAX_ROAD_SNAP_METERS = 500;
const DEMO_HOSTS = new Set(["photon.komoot.io", "photon.komoot.de", "router.project-osrm.org", "routing.openstreetmap.de"]);

function cacheRead<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function cacheWrite<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T, ttl: number, limit: number): void {
  cache.delete(key);
  if (cache.size >= limit) cache.delete(cache.keys().next().value!);
  cache.set(key, { value, expires: Date.now() + ttl });
}

/** Per-instance protection only; add a shared gateway limiter for larger deployments. */
export function enforceMapRateLimit(request: Request, kind: "places" | "route"): void {
  const ip = (request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip") || "anonymous").trim().slice(0, 100);
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const current = rateWindows.get(key);
  const limit = kind === "places" ? 40 : 12;
  if (current && current.expires > now) {
    if (current.count >= limit) throw new MapProviderError("Please wait a moment before trying again.", "RATE_LIMITED", 429, Math.ceil((current.expires - now) / 1000));
    current.count += 1;
    return;
  }
  if (rateWindows.size >= 500) rateWindows.delete(rateWindows.keys().next().value!);
  rateWindows.set(key, { count: 1, expires: now + 60_000 });
}

function providerUrl(kind: "places" | "route"): URL {
  const configured = kind === "places" ? process.env.MAPS_GEOCODER_URL : process.env.MAPS_ROUTING_URL;
  const production = process.env.NODE_ENV === "production";
  const message = kind === "places"
    ? "Location suggestions are unavailable right now. You can enter your location manually."
    : "Road distance is unavailable right now. Please request a quote.";
  if (production && !configured) throw new MapProviderError(message, "MAPS_NOT_CONFIGURED", 503);
  let url: URL;
  try {
    url = new URL(configured || (kind === "places" ? "https://photon.komoot.io/api/" : "https://router.project-osrm.org"));
  } catch {
    throw new MapProviderError(message, "MAPS_NOT_CONFIGURED", 503);
  }
  if ((url.protocol !== "https:" && (production || url.protocol !== "http:")) || url.username || url.password || url.hash || (production && DEMO_HOSTS.has(url.hostname.toLowerCase()))) {
    throw new MapProviderError(message, "MAPS_NOT_CONFIGURED", 503);
  }
  return url;
}

async function waitForDemoSlot(url: URL): Promise<void> {
  if (!DEMO_HOSTS.has(url.hostname.toLowerCase())) return;
  const now = Date.now();
  const available = Math.max(now, demoNextRequest.get(url.hostname) || 0);
  const delay = available - now;
  // Small development bursts queue politely; larger bursts remain bounded.
  if (delay > 5000) {
    throw new MapProviderError("Please wait a moment before trying again.", "RATE_LIMITED", 429, 2);
  }
  demoNextRequest.set(url.hostname, available + 1100);
  if (delay > 0) await new Promise<void>((resolve) => setTimeout(resolve, delay));
}

async function fetchProviderJson(url: URL, allowNoRoute = false): Promise<unknown> {
  await waitForDemoSlot(url);
  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json", "User-Agent": "DheeranCabAndTravels/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new MapProviderError(timeout ? "The map service took too long to respond. Please try again." : "The map service is unavailable. Please try again later.", timeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE", timeout ? 504 : 502);
  }
  let data: unknown;
  try {
    const text = await response.text();
    if (text.length > 500_000) throw new Error("Response too large");
    data = JSON.parse(text);
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new MapProviderError("The map service took too long to respond. Please try again.", "UPSTREAM_TIMEOUT", 504);
    }
    if (!response.ok) throw new MapProviderError("The map service is unavailable. Please try again later.", "UPSTREAM_UNAVAILABLE", 502);
    throw new MapProviderError("The map service returned an unusable response. Please try again.", "UPSTREAM_INVALID_RESPONSE", 502);
  }
  // OSRM uses HTTP 400 for valid requests that cannot find/snap a route.
  const code = data && typeof data === "object" ? (data as { code?: unknown }).code : undefined;
  if (!response.ok && !(allowNoRoute && response.status === 400 && (code === "NoRoute" || code === "NoSegment"))) {
    throw new MapProviderError("The map service is unavailable. Please try again later.", "UPSTREAM_UNAVAILABLE", 502);
  }
  return data;
}

async function sharedRequest<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = pending.get(key);
  if (existing) return existing as Promise<T>;
  if (pending.size >= 50) throw new MapProviderError("The map service is busy. Please try again shortly.", "MAPS_BUSY", 503);
  const request = load();
  pending.set(key, request);
  try { return await request; } finally { pending.delete(key); }
}

function toPlace(feature: unknown): PlaceSelection | null {
  if (!feature || typeof feature !== "object") return null;
  const item = feature as { geometry?: { type?: string; coordinates?: unknown[] }; properties?: Record<string, unknown> };
  const properties = item.properties;
  const coordinates = item.geometry?.coordinates;
  if (!properties || item.geometry?.type !== "Point" || !Array.isArray(coordinates)) return null;
  const country = typeof properties.countrycode === "string" ? properties.countrycode.toUpperCase() : "";
  if (country !== "IN" && !(country === "" && properties.country === "India")) return null;
  const [longitude, latitude] = coordinates;
  if (typeof latitude !== "number" || typeof longitude !== "number" || !coordinatesSchema.safeParse({ latitude, longitude }).success) return null;
  const stringPart = (key: string) => typeof properties[key] === "string" ? (properties[key] as string).trim() : "";
  const street = [stringPart("housenumber"), stringPart("street")].filter(Boolean).join(" ");
  const parts = [stringPart("name"), street, stringPart("locality"), stringPart("city"), stringPart("district"), stringPart("county"), stringPart("state"), stringPart("country")];
  const seen = new Set<string>();
  const label = parts.filter((part) => {
    const key = part.toLocaleLowerCase("en-IN");
    if (!part || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).join(", ").slice(0, 160);
  if (!label) return null;
  const osmId = typeof properties.osm_id === "number" || typeof properties.osm_id === "string" ? String(properties.osm_id) : `${latitude},${longitude}`;
  return { id: `${stringPart("osm_type") || "place"}:${osmId}`, label, latitude, longitude };
}

export async function findPlaces(query: string): Promise<PlaceSelection[]> {
  const normalized = query.trim().replace(/\s+/g, " ");
  if (normalized.length < 3 || normalized.length > 160 || /[\u0000-\u001f\u007f]/.test(normalized)) {
    throw new MapProviderError("Enter a location between 3 and 160 characters.", "INVALID_QUERY", 400);
  }
  const url = providerUrl("places");
  const cacheKey = `${url.origin}${url.pathname}:${normalized.toLocaleLowerCase("en-IN")}`;
  const cached = cacheRead(placeCache, cacheKey);
  if (cached) return cached;
  url.searchParams.set("q", normalized);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  url.searchParams.set("lat", "11.34");
  url.searchParams.set("lon", "77.72");
  url.searchParams.set("countrycode", "IN");
  return sharedRequest(`places:${cacheKey}`, async () => {
    const data = await fetchProviderJson(url);
    if (!data || typeof data !== "object" || !Array.isArray((data as { features?: unknown }).features)) throw new MapProviderError("Location suggestions are unavailable right now.", "UPSTREAM_INVALID_RESPONSE", 502);
    const ids = new Set<string>();
    const places = (data as { features: unknown[] }).features.slice(0, 20).map(toPlace).filter((place): place is PlaceSelection => {
      if (!place || ids.has(place.id)) return false;
      ids.add(place.id);
      return true;
    }).slice(0, 8);
    cacheWrite(placeCache, cacheKey, places, PLACE_TTL, 200);
    return places;
  });
}

export async function calculateRoadRoute(input: RouteRequest): Promise<RouteResult> {
  const parsed = routeRequestSchema.safeParse(input);
  if (!parsed.success) throw new MapProviderError("Choose different, valid pickup and drop locations from the suggestions.", "INVALID_COORDINATES", 400);
  const request = parsed.data;
  const url = providerUrl("route");
  const coordinate = (point: RouteRequest["pickup"]) => `${point.longitude},${point.latitude}`;
  const coordinates = [coordinate(request.pickup), coordinate(request.drop)];
  const prefix = url.pathname.replace(/\/+$/, "");
  url.pathname = `${/\/route\/v1\/driving$/.test(prefix) ? prefix : `${prefix}/route/v1/driving`}/${coordinates.join(";")}`;
  url.searchParams.set("overview", "false");
  url.searchParams.set("steps", "false");
  url.searchParams.set("alternatives", "false");
  url.searchParams.set("continue_straight", "false");
  url.searchParams.set("radiuses", `${MAX_ROAD_SNAP_METERS};${MAX_ROAD_SNAP_METERS}`);
  const cacheKey = `one-way-v2:${url.toString()}`;
  const cached = cacheRead(routeCache, cacheKey);
  if (cached) return forJourney(cached, request.roundTrip);
  const base = await sharedRequest(`route:${cacheKey}`, async () => {
    const data = await fetchProviderJson(url, true) as { code?: string; routes?: Array<{ distance?: unknown; duration?: unknown }>; waypoints?: unknown };
    if (data?.code === "NoRoute" || data?.code === "NoSegment") throw new MapProviderError("No driving route was found for these locations. Please request a quote.", "NO_ROUTE", 422);
    const route = data?.routes?.[0];
    if (data?.code !== "Ok" || !route || typeof route.distance !== "number" || !Number.isFinite(route.distance) || route.distance <= 0 || typeof route.duration !== "number" || !Number.isFinite(route.duration) || route.duration <= 0) {
      throw new MapProviderError("A driving route could not be calculated. Please request a quote.", "NO_ROUTE", 422);
    }
    validateRouteWaypoints(data.waypoints, [request.pickup, request.drop]);
    // Billing uses the displayed two-decimal one-way distance consistently.
    const oneWayDistanceKm = Math.round((route.distance / 1000 + Number.EPSILON) * 100) / 100;
    if (oneWayDistanceKm <= 0) throw new MapProviderError("This route is too short for an online estimate. Please request a quote.", "NO_ROUTE", 422);
    const result: RouteResult = {
      oneWayDistanceKm,
      journeyMultiplier: 1,
      distanceKm: oneWayDistanceKm,
      durationMinutes: route.duration / 60,
      attribution: "Road routing by OSRM · © OpenStreetMap contributors",
    };
    cacheWrite(routeCache, cacheKey, result, ROUTE_TTL, 100);
    return result;
  });
  return forJourney(base, request.roundTrip);
}

function straightLineMeters(a: RouteRequest["pickup"], b: RouteRequest["pickup"]): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDifference = radians(b.latitude - a.latitude);
  const longitudeDifference = radians(b.longitude - a.longitude);
  const haversine = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(longitudeDifference / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, haversine))));
}

/** Never quote a route that silently moved a selected location to a distant road. */
function validateRouteWaypoints(value: unknown, requested: RouteRequest["pickup"][]): void {
  const invalid = () => new MapProviderError("A nearby drivable road could not be confirmed for these locations. Please choose a more precise pickup or drop location.", "NO_ROUTE", 422);
  if (!Array.isArray(value) || value.length !== requested.length) throw invalid();
  for (let index = 0; index < requested.length; index += 1) {
    const waypoint = value[index] as { distance?: unknown; location?: unknown } | null;
    if (!waypoint || typeof waypoint.distance !== "number" || !Number.isFinite(waypoint.distance) || waypoint.distance < 0 || waypoint.distance > MAX_ROAD_SNAP_METERS || !Array.isArray(waypoint.location) || waypoint.location.length !== 2) throw invalid();
    const parsed = coordinatesSchema.safeParse({ longitude: waypoint.location[0], latitude: waypoint.location[1] });
    if (!parsed.success || straightLineMeters(requested[index], parsed.data) > MAX_ROAD_SNAP_METERS) throw invalid();
  }
}

export function mapErrorResponse(error: unknown): Response {
  const known = error instanceof MapProviderError;
  return Response.json({ error: {
    code: known ? error.code : "MAPS_UNAVAILABLE",
    message: known ? error.message : "The map service is unavailable right now. Please try again later.",
  } }, {
    status: known ? error.status : 502,
    headers: {
      "Cache-Control": "no-store",
      ...(known && error.retryAfter ? { "Retry-After": String(error.retryAfter) } : {}),
    },
  });
}
