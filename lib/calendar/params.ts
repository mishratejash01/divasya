// Query parsing for /api/calendar and /api/calendar/search. Both routes are
// public and do ephemeris work, so every value is checked before any is used;
// a bad value is a 400, never a computation on garbage.
import { DateTime } from "luxon";
import { isValidZone } from "./dates";
import { isSystem, type RegionalSystem } from "./types";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export interface PlaceQuery { lat: number; lon: number; tz: string; system: RegionalSystem }
export interface MonthQuery extends PlaceQuery { year: number; month: number }
export interface SearchQuery extends PlaceQuery { q: string; from: string; months: number }

// Same fallback as /api/panchang, for a caller that sends no place at all.
const DEFAULT_PLACE = { lat: 17.385, lon: 78.4867, tz: "Asia/Kolkata" };
const MAX_QUERY = 80;

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** An integer param in [min, max]; `def` when absent. NaN marks a bad value. */
function int(sp: URLSearchParams, key: string, def: number, min: number, max: number): number {
  const raw = sp.get(key);
  if (raw == null || raw === "") return def;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
}

function place(sp: URLSearchParams): Parsed<PlaceQuery> {
  const rawLat = sp.get("lat"), rawLon = sp.get("lon");
  let lat = DEFAULT_PLACE.lat, lon = DEFAULT_PLACE.lon;
  if (rawLat != null || rawLon != null) {
    lat = Number(rawLat); lon = Number(rawLon);
    if (rawLat == null || rawLon == null || rawLat === "" || rawLon === "") return fail("lat and lon go together");
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) return fail("lat must be between -90 and 90");
    if (!Number.isFinite(lon) || Math.abs(lon) > 180) return fail("lon must be between -180 and 180");
  }
  const tz = sp.get("tz") || DEFAULT_PLACE.tz;
  if (!isValidZone(tz)) return fail("unknown time zone");
  const s = sp.get("system");
  return { ok: true, value: { lat, lon, tz, system: isSystem(s) ? s : "north" } };
}

export function parseMonthQuery(sp: URLSearchParams, nowMs: number): Parsed<MonthQuery> {
  const p = place(sp);
  if (!p.ok) return p;
  const now = DateTime.fromMillis(nowMs, { zone: p.value.tz });
  const year = int(sp, "year", now.year, 1900, 2100);
  const month = int(sp, "month", now.month, 1, 12);
  if (Number.isNaN(year)) return fail("year must be 1900–2100");
  if (Number.isNaN(month)) return fail("month must be 1–12");
  return { ok: true, value: { ...p.value, year, month } };
}

export function parseSearchQuery(sp: URLSearchParams, nowMs: number): Parsed<SearchQuery> {
  const p = place(sp);
  if (!p.ok) return p;
  const q = (sp.get("q") ?? "").trim();
  if (!q) return fail("q is required");
  if (q.length > MAX_QUERY) return fail("q is too long");
  const rawFrom = sp.get("from");
  let from = DateTime.fromMillis(nowMs, { zone: p.value.tz }).toISODate()!;
  if (rawFrom) {
    const d = DateTime.fromFormat(rawFrom, "yyyy-MM-dd", { zone: "utc" });
    if (!d.isValid || d.year < 1900 || d.year > 2100) return fail("from must be a date, YYYY-MM-DD");
    from = rawFrom;
  }
  const raw = Number(sp.get("months") ?? 12);
  const months = Number.isFinite(raw) ? Math.min(24, Math.max(1, Math.round(raw))) : 12;
  return { ok: true, value: { ...p.value, q, from, months } };
}
