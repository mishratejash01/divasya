// Sun and moon anchors of civil days, computed the same way for the grid and
// for search so both pick the same observance day. Server-only (ephemeris).
import type { EphemerisProvider } from "../astro/types";
import { dateToJd, jdToDate } from "../astro/riseset";
import { addDays, localMidnight, weekdayOf } from "./dates";
import type { KaalDay } from "./rules";

export interface Place { lat: number; lon: number; tz: string }

/** Rise/set searches from local midnight; polar day/night falls back to 06:00 / 18:00. */
export function makeKaalDays(provider: EphemerisProvider, place: Place) {
  const cache = new Map<string, KaalDay & { moonset: number | null; polar: boolean }>();
  const sunriseOf = (date: string): { jd: number; polar: boolean } => {
    const jd0 = dateToJd(new Date(localMidnight(date, place.tz)));
    const r = provider.riseSet(jd0, "sun", place.lat, place.lon, { event: "rise" });
    return r == null ? { jd: jd0 + 6 / 24, polar: true } : { jd: r, polar: false };
  };
  const ms = (jd: number) => jdToDate(jd).getTime();

  return function kaalDay(date: string) {
    const hit = cache.get(date);
    if (hit) return hit;
    const { lat, lon, tz } = place;
    const rise = sunriseOf(date);
    const setJd = provider.riseSet(rise.jd, "sun", lat, lon, { event: "set" }) ?? rise.jd + 0.5;
    const next = sunriseOf(addDays(date, 1));
    const mid = localMidnight(date, tz), nextMid = localMidnight(addDays(date, 1), tz);
    const jdMid = dateToJd(new Date(mid));
    // A moonrise/moonset found after local midnight may belong to the next day
    // (about once a month the moon does not rise on a given civil day).
    const within = (jd: number | null) => (jd != null && ms(jd) < nextMid ? ms(jd) : null);
    const d = {
      date, weekday: weekdayOf(date),
      sunrise: ms(rise.jd), sunset: ms(setJd), nextSunrise: ms(next.jd),
      moonrise: within(provider.riseSet(jdMid, "moon", lat, lon, { event: "rise" })),
      moonset: within(provider.riseSet(jdMid, "moon", lat, lon, { event: "set" })),
      polar: rise.polar || next.polar,
    };
    cache.set(date, d);
    return d;
  };
}
