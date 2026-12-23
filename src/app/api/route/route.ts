import { calculateRoadRoute, enforceMapRateLimit, MapProviderError, mapErrorResponse, routeRequestSchema } from "@/lib/map-providers";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  try {
    enforceMapRateLimit(request, "route");
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      throw new MapProviderError("Please send a valid route request.", "INVALID_REQUEST", 415);
    }
    const body = await request.text();
    if (body.length > 2048) throw new MapProviderError("The route request is too large.", "INVALID_REQUEST", 413);
    let input: unknown;
    try { input = JSON.parse(body); } catch { throw new MapProviderError("Please send a valid route request.", "INVALID_REQUEST", 400); }
    const parsed = routeRequestSchema.safeParse(input);
    if (!parsed.success) throw new MapProviderError("Choose different, valid pickup and drop locations from the suggestions.", "INVALID_COORDINATES", 400);
    const route = await calculateRoadRoute(parsed.data);
    return Response.json(route, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return mapErrorResponse(error);
  }
}
