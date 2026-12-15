// Good Day Finder: the muhurta engine runs on the server (it computes a full
// panchang per day), so the screen asks here.
//   GET /api/muhurta?activity=marriage&days=30&from=YYYY-MM-DD&place=Varanasi
//   (or lat, lon, tz instead of place)
import { findMuhurta } from "@/lib/muhurta/index";
import { geocodePlace } from "@/lib/geocode";

export const runtime = "nodejs";
export const maxDuration = 60;

const ACTIVITIES = new Set(["marriage", "griha_pravesh", "vehicle", "business", "mundan", "naamkaran"]);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const activity = u.searchParams.get("activity") || "marriage";
  if (!ACTIVITIES.has(activity)) return Response.json({ error: "unknown activity" }, { status: 400 });
  const days = Math.min(180, Math.max(1, Number(u.searchParams.get("days")) || 30));

  let lat = Number(u.searchParams.get("lat") ?? NaN);
  let lon = Number(u.searchParams.get("lon") ?? NaN);
  let tz = u.searchParams.get("tz") || "";
  let display = "";
  const place = u.searchParams.get("place");
  if ((Number.isNaN(lat) || Number.isNaN(lon)) && place) {
    const g = await geocodePlace(place);
    if (g) { lat = g.lat; lon = g.lon; tz = tz || g.tz; display = g.display; }
  }
  if (Number.isNaN(lat) || Number.isNaN(lon)) { lat = 28.6139; lon = 77.209; display = "Delhi, India"; }
  if (!tz) tz = "Asia/Kolkata";

  const f = u.searchParams.get("from") || new Date().toISOString().slice(0, 10);
  const from = new Date(`${f}T00:00:00Z`);
  if (Number.isNaN(from.getTime())) return Response.json({ error: "bad from date" }, { status: 400 });
  const to = new Date(from.getTime() + (days - 1) * 86400000);

  try {
    const list = await findMuhurta(activity, from, to, lat, lon, tz);
    return Response.json(
      { location: { lat, lon, tz, display }, days: list },
      { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } },
    );
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
