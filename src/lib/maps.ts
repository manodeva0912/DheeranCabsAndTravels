/** Shared DTOs and browser requests. Provider URLs are kept in server-only code. */
export type Coordinates = { latitude: number; longitude: number };
export type PlaceSelection = Coordinates & { id: string; label: string };
export type RouteResult = {
  oneWayDistanceKm: number;
  journeyMultiplier: 1 | 2;
  distanceKm: number;
  durationMinutes: number;
  attribution?: string;
};

/** Quote either trip from the same rounded outward road distance. */
export function forJourney(base: RouteResult, roundTrip: boolean): RouteResult {
  const journeyMultiplier = roundTrip ? 2 : 1;
  return {
    ...base,
    journeyMultiplier,
    distanceKm: Math.round(base.oneWayDistanceKm * journeyMultiplier * 100) / 100,
    durationMinutes: base.durationMinutes / base.journeyMultiplier * journeyMultiplier,
  };
}
export type RouteRequest = {
  pickup: Coordinates;
  drop: Coordinates;
  roundTrip?: boolean;
};

export class MapsApiError extends Error {
  constructor(message: string, public code: string, public status: number) {
    super(message);
    this.name = "MapsApiError";
  }
}

type CacheEntry<T> = { value: T; expires: number };
const placeCache = new Map<string, CacheEntry<PlaceSelection[]>>();
const routeCache = new Map<string, CacheEntry<RouteResult>>();
const CLIENT_CACHE_TTL = 5 * 60_000;
const CLIENT_CACHE_LIMIT = 50;

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function remember<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T): void {
  cache.delete(key);
  if (cache.size >= CLIENT_CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(key, { value, expires: Date.now() + CLIENT_CACHE_TTL });
}

async function readApiResponse<T>(response: Response): Promise<T> {
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new MapsApiError("The map service did not return a usable response. Please try again.", "INVALID_RESPONSE", 502);
  }
  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string } })?.error;
    throw new MapsApiError(
      error?.message || "The map service is unavailable. Please try again later.",
      error?.code || "MAPS_UNAVAILABLE",
      response.status,
    );
  }
  return data as T;
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSelection[]> {
  const normalized = query.trim().replace(/\s+/g, " ");
  if (normalized.length < 3) return [];
  if (normalized.length > 160) throw new MapsApiError("Please shorten the location to 160 characters.", "INVALID_QUERY", 400);
  const cacheKey = normalized.toLocaleLowerCase("en-IN");
  const cached = getCached(placeCache, cacheKey);
  if (cached) return cached;
  const response = await fetch(`/api/places?q=${encodeURIComponent(normalized)}`, { signal });
  const data = await readApiResponse<{ places: PlaceSelection[] }>(response);
  if (!Array.isArray(data.places)) throw new MapsApiError("Location suggestions are unavailable right now.", "INVALID_RESPONSE", 502);
  remember(placeCache, cacheKey, data.places);
  return data.places;
}

export async function getRoadRoute(request: RouteRequest, signal?: AbortSignal): Promise<RouteResult> {
  // Strip presentation fields when callers pass structurally compatible places.
  const payload: RouteRequest = {
    pickup: { latitude: request.pickup.latitude, longitude: request.pickup.longitude },
    drop: { latitude: request.drop.latitude, longitude: request.drop.longitude },
    roundTrip: false,
  };
  const cacheKey = JSON.stringify([
    payload.pickup.latitude, payload.pickup.longitude,
    payload.drop.latitude, payload.drop.longitude, "one-way-v2",
  ]);
  const cached = getCached(routeCache, cacheKey);
  if (cached) return forJourney(cached, Boolean(request.roundTrip));
  const response = await fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await readApiResponse<RouteResult>(response);
  if (!Number.isFinite(data.oneWayDistanceKm) || data.oneWayDistanceKm <= 0 || data.journeyMultiplier !== 1 || data.distanceKm !== data.oneWayDistanceKm || !Number.isFinite(data.durationMinutes) || data.durationMinutes <= 0) {
    throw new MapsApiError("A driving route could not be calculated. Please request a quote.", "NO_ROUTE", 422);
  }
  remember(routeCache, cacheKey, data);
  return forJourney(data, Boolean(request.roundTrip));
}
