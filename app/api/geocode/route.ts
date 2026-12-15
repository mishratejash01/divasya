// Place text → { lat, lon, tz, display }. Thin wrapper over lib/geocode (which
// caches every lookup in Supabase), so client screens can turn the person's
// saved location into coordinates for their panchang and muhurta.
// GET /api/geocode?place=Varanasi
import { geocodePlace } from "@/lib/geocode";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function GET(req: Request) {
  const place = (new URL(req.url).searchParams.get("place") || "").trim().slice(0, 200);
  if (!place) return Response.json({ error: "place required" }, { status: 400 });
  const geo = await geocodePlace(place);
  if (!geo) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(geo, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
}
