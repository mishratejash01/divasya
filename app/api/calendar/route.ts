// One month of the Hindu calendar for a place.
//   GET /api/calendar?year=2026&month=12&lat&lon&tz&system=north
// Days carry sun/moon times, every tithi/nakshatra/yoga/karana touching the
// panchang day, masa, the chosen regional month and era, observances and
// festivals. Months are kept for ten minutes per place and system: the grid is
// browsed back and forth, and the answer only changes with the festival table.
import { month } from "@/lib/calendar";
import { festivalsBetween, loadFestivals } from "@/lib/calendar/festivals";
import { parseMonthQuery } from "@/lib/calendar/params";
import type { CalMonth } from "@/lib/calendar/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 64;
const cache = new Map<string, { at: number; data: CalMonth }>();

export async function GET(req: Request) {
  const p = parseMonthQuery(new URL(req.url).searchParams, Date.now());
  if (!p.ok) return Response.json({ error: p.error }, { status: 400 });
  const { year, month: m, lat, lon, tz, system } = p.value;

  const key = [year, m, lat.toFixed(4), lon.toFixed(4), tz, system].join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return Response.json(hit.data);

  try {
    const mm = String(m).padStart(2, "0");
    const festivals = festivalsBetween(await loadFestivals(), `${year}-${mm}-01`, `${year}-${mm}-31`);
    const data = await month(year, m, lat, lon, tz, { system, festivals });
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: Date.now(), data });
    return Response.json(data);
  } catch (e) {
    console.error("calendar month failed", e);
    return Response.json({ error: "Could not compute this month" }, { status: 500 });
  }
}
