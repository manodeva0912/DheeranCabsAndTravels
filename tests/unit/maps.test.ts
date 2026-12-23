import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pickup = { latitude: 11.34, longitude: 77.72 };
const drop = { latitude: 11.41, longitude: 76.7 };
const feature = (properties: Record<string, unknown> = {}, coordinates = [77.72, 11.34]) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates },
  properties: { osm_id: 123, osm_type: "R", name: "Erode", state: "Tamil Nadu", country: "India", countrycode: "IN", ...properties },
});
const photonResponse = () => Response.json({ type: "FeatureCollection", features: [feature()] });
const validWaypoints = () => [
  { distance: 0, location: [pickup.longitude, pickup.latitude] },
  { distance: 0, location: [drop.longitude, drop.latitude] },
];
const osrmResponse = () => Response.json({ code: "Ok", routes: [{ distance: 100_000, duration: 7200 }], waypoints: validWaypoints() });
const postRequest = (body: unknown = { pickup, drop }) => new Request("https://site.example/api/route", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-forwarded-for": "192.0.2.1" },
  body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("MAPS_GEOCODER_URL", "https://geocoder.example.test/api/");
  vi.stubEnv("MAPS_ROUTING_URL", "https://routing.example.test");
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("place search API", () => {
  it.each(["", "ab", "a".repeat(161)])("rejects invalid query %j without contacting a provider", async (query) => {
    const { GET } = await import("@/app/api/places/route");
    const response = await GET(new Request(`https://site.example/api/places?q=${encodeURIComponent(query)}`));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_QUERY");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requires an explicit geocoder in production", async () => {
    vi.stubEnv("MAPS_GEOCODER_URL", "");
    const { GET } = await import("@/app/api/places/route");
    const response = await GET(new Request("https://site.example/api/places?q=Erode"));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("MAPS_NOT_CONFIGURED");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("blocks an explicitly configured public demo geocoder in production", async () => {
    vi.stubEnv("MAPS_GEOCODER_URL", "https://photon.komoot.io/api/");
    const { findPlaces } = await import("@/lib/map-providers");
    await expect(findPlaces("Erode")).rejects.toMatchObject({ code: "MAPS_NOT_CONFIGURED", status: 503 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("biases Erode, requests English and India, and returns bounded, deduplicated Indian places", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ features: [
      feature(), feature(), feature({ osm_id: 456, name: "Outside India", countrycode: "US", country: "United States" }),
      feature({ osm_id: 789 }, [181, 11.34]),
    ] }));
    const { GET } = await import("@/app/api/places/route");
    const response = await GET(new Request("https://site.example/api/places?q=Erode"));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.places).toEqual([{ id: "R:123", label: "Erode, Tamil Nadu, India", ...pickup }]);
    expect(data.attribution).toContain("OpenStreetMap");
    const calledUrl = new URL(String(vi.mocked(fetch).mock.calls[0][0]));
    expect(Object.fromEntries(calledUrl.searchParams)).toMatchObject({ q: "Erode", countrycode: "IN", lang: "en", lat: "11.34", lon: "77.72", limit: "8" });
  });

  it("returns empty suggestions only for an actual empty provider result", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ features: [] }));
    const { findPlaces } = await import("@/lib/map-providers");
    expect(await findPlaces("Unknown place")).toEqual([]);
  });

  it("caches normalized repeat queries", async () => {
    vi.mocked(fetch).mockImplementation(async () => photonResponse());
    const { findPlaces } = await import("@/lib/map-providers");
    await findPlaces(" Erode ");
    await findPlaces("erode");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("coalesces simultaneous identical provider requests", async () => {
    let finish!: (response: Response) => void;
    vi.mocked(fetch).mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve; }));
    const { findPlaces } = await import("@/lib/map-providers");
    const first = findPlaces("Erode");
    const second = findPlaces("Erode");
    await Promise.resolve();
    finish(photonResponse());
    const [a, b] = await Promise.all([first, second]);
    expect(a).toEqual(b);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("politely spaces development demo requests without rejecting normal typing bursts", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T00:00:00Z"));
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MAPS_GEOCODER_URL", "");
    const times: number[] = [];
    vi.mocked(fetch).mockImplementation(async () => { times.push(Date.now()); return photonResponse(); });
    const { findPlaces } = await import("@/lib/map-providers");
    const first = findPlaces("Erode");
    const second = findPlaces("Coimbatore");
    await vi.advanceTimersByTimeAsync(1100);
    await Promise.all([first, second]);
    expect(times).toHaveLength(2);
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(1100);
  });

  it("returns a structured upstream error instead of false no-results", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ error: "provider failure" }, { status: 503 }));
    const { GET } = await import("@/app/api/places/route");
    const response = await GET(new Request("https://site.example/api/places?q=Erode"));
    expect(response.status).toBe(502);
    expect((await response.json()).error.code).toBe("UPSTREAM_UNAVAILABLE");
  });

  it("rejects a malformed provider schema", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ results: [] }));
    const { findPlaces } = await import("@/lib/map-providers");
    await expect(findPlaces("Erode")).rejects.toMatchObject({ code: "UPSTREAM_INVALID_RESPONSE", status: 502 });
  });

  it("limits repeated requests per client and emits Retry-After", async () => {
    vi.mocked(fetch).mockImplementation(async () => photonResponse());
    const { GET } = await import("@/app/api/places/route");
    for (let index = 0; index < 40; index += 1) {
      expect((await GET(new Request("https://site.example/api/places?q=Erode"))).status).toBe(200);
    }
    const limited = await GET(new Request("https://site.example/api/places?q=Erode"));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("browser map request boundary", () => {
  it("strips id and label from selected places before sending coordinate DTOs", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ oneWayDistanceKm: 100, journeyMultiplier: 1, distanceKm: 100, durationMinutes: 120 }));
    const { getRoadRoute } = await import("@/lib/maps");
    const selectedPickup = { ...pickup, id: "pickup", label: "Erode, Tamil Nadu, India" };
    const selectedDrop = { ...drop, id: "drop", label: "Ooty, Tamil Nadu, India" };
    await getRoadRoute({ pickup: selectedPickup, drop: selectedDrop, roundTrip: true });
    const body = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
    expect(body).toEqual({ pickup, drop, roundTrip: false });
  });

  it("keeps 42.32 km as the base and produces 84.64 km on round-trip selection without another request", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ oneWayDistanceKm: 42.32, journeyMultiplier: 1, distanceKm: 42.32, durationMinutes: 30 }))
      .mockResolvedValueOnce(Response.json({ oneWayDistanceKm: 32, journeyMultiplier: 1, distanceKm: 32, durationMinutes: 25 }));
    const { getRoadRoute } = await import("@/lib/maps");
    const oneWay = await getRoadRoute({ pickup, drop, roundTrip: false });
    const roundTrip = await getRoadRoute({ pickup, drop, roundTrip: true });
    const backToOneWay = await getRoadRoute({ pickup, drop, roundTrip: false });
    expect(oneWay).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 1, distanceKm: 42.32 });
    expect(roundTrip).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 2, distanceKm: 84.64 });
    expect(roundTrip.distanceKm).toBe(oneWay.distanceKm * 2);
    expect(backToOneWay.distanceKm).toBe(oneWay.distanceKm);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("derives either journey repeatedly from the same base without compounding the multiplier", async () => {
    const { forJourney } = await import("@/lib/maps");
    const base = { oneWayDistanceKm: 42.32, journeyMultiplier: 1 as const, distanceKm: 42.32, durationMinutes: 30 };
    const roundTrip = forJourney(base, true);
    expect(roundTrip).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 2, distanceKm: 84.64, durationMinutes: 60 });
    expect(forJourney(roundTrip, true)).toEqual(roundTrip);
    expect(forJourney(roundTrip, false)).toMatchObject(base);
  });
});

describe("road routing API", () => {
  it.each([
    { pickup: { latitude: 91, longitude: 77 }, drop },
    { pickup: { latitude: 11, longitude: 181 }, drop },
    { pickup: { latitude: "11.34", longitude: 77.72 }, drop },
    { pickup, drop: pickup },
    { pickup, drop, url: "http://127.0.0.1/private" },
    { pickup, drop, roundTrip: "true" },
  ])("rejects invalid coordinates, identical places and arbitrary upstream inputs", async (input) => {
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest(input));
    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON and wrong content type", async () => {
    const { POST } = await import("@/app/api/route/route");
    const badJson = await POST(new Request("https://site.example/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" }));
    expect(badJson.status).toBe(400);
    const badType = await POST(new Request("https://site.example/api/route", { method: "POST", body: "{}" }));
    expect(badType.status).toBe(415);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requires an explicit routing service in production", async () => {
    vi.stubEnv("MAPS_ROUTING_URL", "");
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("MAPS_NOT_CONFIGURED");
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["https://router.project-osrm.org", "https://routing.openstreetmap.de/routed-car", "http://routing.example.test"])("refuses a production demo or unencrypted provider %s", async (url) => {
    vi.stubEnv("MAPS_ROUTING_URL", url);
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    await expect(calculateRoadRoute({ pickup, drop })).rejects.toMatchObject({ code: "MAPS_NOT_CONFIGURED", status: 503 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("converts actual road metres and seconds to km and minutes", async () => {
    vi.mocked(fetch).mockResolvedValue(osrmResponse());
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ oneWayDistanceKm: 100, journeyMultiplier: 1, distanceKm: 100, durationMinutes: 120, attribution: expect.stringContaining("OpenStreetMap") });
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]));
    expect(url.pathname).toBe("/route/v1/driving/77.72,11.34;76.7,11.41");
    expect(url.searchParams.get("overview")).toBe("false");
    expect(url.searchParams.get("radiuses")).toBe("500;500");
  });

  it("uses one 42.32 km road route and doubles it to 84.64 km for a round trip", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ code: "Ok", routes: [{ distance: 42_320, duration: 1800 }], waypoints: validWaypoints() }))
      .mockResolvedValueOnce(Response.json({ code: "Ok", routes: [{ distance: 32_000, duration: 1200 }], waypoints: validWaypoints() }));
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    const oneWay = await calculateRoadRoute({ pickup, drop, roundTrip: false });
    const roundTrip = await calculateRoadRoute({ pickup, drop, roundTrip: true });
    expect(oneWay).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 1, distanceKm: 42.32 });
    expect(roundTrip).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 2, distanceKm: 84.64 });
    expect(roundTrip.distanceKm).toBe(oneWay.distanceKm * 2);
    expect(roundTrip.durationMinutes).toBe(oneWay.durationMinutes * 2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(new URL(String(vi.mocked(fetch).mock.calls[0][0])).pathname).toBe("/route/v1/driving/77.72,11.34;76.7,11.41");
  });

  it("can start with a round trip and reuse the same one-way base when changed back", async () => {
    vi.mocked(fetch).mockImplementation(async () => Response.json({ code: "Ok", routes: [{ distance: 42_320, duration: 1800 }], waypoints: validWaypoints() }));
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    const roundTrip = await calculateRoadRoute({ pickup, drop, roundTrip: true });
    const oneWay = await calculateRoadRoute({ pickup, drop, roundTrip: false });
    expect(roundTrip.distanceKm).toBe(84.64);
    expect(oneWay.distanceKm).toBe(42.32);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(new URL(String(vi.mocked(fetch).mock.calls[0][0])).pathname.split(";")).toHaveLength(2);
  });

  it("rounds the billable one-way base once so 42.324 km visibly becomes 42.32 km and 84.64 km", async () => {
    vi.mocked(fetch).mockImplementation(async () => Response.json({ code: "Ok", routes: [{ distance: 42_324, duration: 1800 }], waypoints: validWaypoints() }));
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    const oneWay = await calculateRoadRoute({ pickup, drop, roundTrip: false });
    const roundTrip = await calculateRoadRoute({ pickup, drop, roundTrip: true });
    expect(oneWay).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 1, distanceKm: 42.32 });
    expect(roundTrip).toMatchObject({ oneWayDistanceKm: 42.32, journeyMultiplier: 2, distanceKm: 84.64 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("coalesces simultaneous one-way and round-trip requests against the same base route", async () => {
    vi.mocked(fetch).mockImplementation(async () => osrmResponse());
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    const [oneWay, roundTrip] = await Promise.all([
      calculateRoadRoute({ pickup, drop, roundTrip: false }),
      calculateRoadRoute({ pickup, drop, roundTrip: true }),
    ]);
    expect(oneWay.distanceKm).toBe(100);
    expect(roundTrip.distanceKm).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { description: "missing waypoints", waypoints: undefined },
    { description: "empty waypoints", waypoints: [] },
    { description: "only one waypoint", waypoints: [validWaypoints()[0]] },
    { description: "three waypoints", waypoints: [...validWaypoints(), validWaypoints()[0]] },
    { description: "negative snap distance", waypoints: [{ distance: -1, location: [pickup.longitude, pickup.latitude] }, validWaypoints()[1]] },
    { description: "non-numeric snap distance", waypoints: [validWaypoints()[0], { distance: null, location: [drop.longitude, drop.latitude] }] },
    { description: "reported offset above 500 metres", waypoints: [validWaypoints()[0], { distance: 501, location: [drop.longitude, drop.latitude] }] },
    { description: "longitude outside its range", waypoints: [validWaypoints()[0], { distance: 0, location: [181, drop.latitude] }] },
    { description: "non-numeric snapped latitude", waypoints: [validWaypoints()[0], { distance: 0, location: [drop.longitude, "11.41"] }] },
    { description: "incomplete location coordinates", waypoints: [validWaypoints()[0], { distance: 0, location: [drop.longitude] }] },
    { description: "actual offset above 500 metres", waypoints: [validWaypoints()[0], { distance: 0, location: [drop.longitude + 0.01, drop.latitude] }] },
  ])("rejects $description without quoting", async ({ waypoints }) => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ code: "Ok", routes: [{ distance: 42_320, duration: 1800 }], waypoints }));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data.error.code).toBe("NO_ROUTE");
    expect(data.distanceKm).toBeUndefined();
  });

  it("rejects the reproduced Guruvareddiyur snap that moved the destination over 22 km", async () => {
    const erode = { latitude: 11.3306483, longitude: 77.7276519 };
    const guruvareddiyur = { latitude: 11.6423077, longitude: 77.6802128 };
    vi.mocked(fetch).mockResolvedValue(Response.json({
      code: "Ok", routes: [{ distance: 33_121.3, duration: 2400 }],
      waypoints: [
        { distance: 18.49, location: [77.7276, 11.3306] },
        { distance: 22_911.31, location: [77.694897, 11.435695] },
      ],
    }));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest({ pickup: erode, drop: guruvareddiyur, roundTrip: true }));
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data.error.code).toBe("NO_ROUTE");
    expect(data.distanceKm).toBeUndefined();
  });

  it("checks the actual snap offset even when the provider reports zero displacement", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({
      code: "Ok", routes: [{ distance: 32_000, duration: 1800 }],
      waypoints: [validWaypoints()[0], { distance: 0, location: [77.694897, 11.435695] }],
    }));
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    await expect(calculateRoadRoute({ pickup, drop })).rejects.toMatchObject({ status: 422, code: "NO_ROUTE" });
  });

  it("rejects a route under 5 metres that would round the quoted one-way base to zero", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ code: "Ok", routes: [{ distance: 4, duration: 10 }], waypoints: validWaypoints() }));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data.error.code).toBe("NO_ROUTE");
    expect(data.distanceKm).toBeUndefined();
  });

  it.each([
    { code: "NoRoute" },
    { code: "NoSegment" },
    { code: "Ok", routes: [{ distance: 0, duration: 0 }] },
    { code: "Ok", routes: [{ distance: -10, duration: 100 }] },
    { code: "Ok", routes: [] },
  ])("never invents a distance when no usable driving route exists", async (payload) => {
    vi.mocked(fetch).mockResolvedValue(Response.json(payload));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data.error.code).toBe("NO_ROUTE");
    expect(data.distanceKm).toBeUndefined();
  });

  it("returns a timeout error and never a fallback distance", async () => {
    vi.mocked(fetch).mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(504);
    expect((await response.json()).error.code).toBe("UPSTREAM_TIMEOUT");
  });

  it.each(["NoRoute", "NoSegment"])("recognizes OSRM's HTTP400 %s as a missing road route", async (code) => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ code }, { status: 400 }));
    const { POST } = await import("@/app/api/route/route");
    const response = await POST(postRequest());
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("NO_ROUTE");
  });

  it("shares the one-way cache across one-way and round-trip journeys", async () => {
    vi.mocked(fetch).mockImplementation(async () => osrmResponse());
    const { calculateRoadRoute } = await import("@/lib/map-providers");
    await calculateRoadRoute({ pickup, drop });
    await calculateRoadRoute({ pickup, drop });
    await calculateRoadRoute({ pickup, drop, roundTrip: true });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
