import { enforceMapRateLimit, findPlaces, mapErrorResponse } from "@/lib/map-providers";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  try {
    enforceMapRateLimit(request, "places");
    const places = await findPlaces(new URL(request.url).searchParams.get("q") || "");
    return Response.json({ places, attribution: "© OpenStreetMap contributors" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return mapErrorResponse(error);
  }
}
