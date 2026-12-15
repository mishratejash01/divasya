// Upcoming observances and festivals by name, for a place.
//   GET /api/calendar/search?q=ekadashi&from=2026-12-02&months=12&lat&lon&tz&system
// Observances (Ekadashi, Pradosh, Sankashti…) are computed with the same rules
// as the month grid; festivals come from the catalog table.
import { search } from "@/lib/calendar";
import { loadFestivals } from "@/lib/calendar/festivals";
import { parseSearchQuery } from "@/lib/calendar/params";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const p = parseSearchQuery(new URL(req.url).searchParams, Date.now());
  if (!p.ok) return Response.json({ error: p.error }, { status: 400 });
  const { q, from, months, lat, lon, tz, system } = p.value;
  try {
    const hits = await search(q, from, months, lat, lon, tz, { system, festivals: await loadFestivals() });
    return Response.json({ q, from, months, hits });
  } catch (e) {
    console.error("calendar search failed", e);
    return Response.json({ error: "Could not search the calendar" }, { status: 500 });
  }
}
