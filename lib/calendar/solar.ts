// ============================================================================
//  DIVASYA · Calendar — Tamil and Malayalam solar months
//  A solar month is the Sun's stay in one sidereal sign; it opens on the civil
//  day of the Sankranti (the ingress) if the ingress comes before that day's
//  cut-off, else on the next day:
//   Tamil      cut-off = sunset ("If Sankranthi takes place after sunset then
//              the year begins on the following day", Drik on Puthandu).
//   Malayalam  cut-off = end of aparahna, 3/5 of the daytime after sunrise.
//  So a civil day belongs to the sign the Sun is in at that day's cut-off.
// ============================================================================

import { norm360 } from "../astro/constants";
import { jdToDate, dateToJd } from "../astro/riseset";
import type { LumFn } from "../panchang/angas";
import { addDays, daysBetween, localDate } from "./dates";
import type { KaalDay } from "./rules";

export type SolarSystem = "tamil" | "malayalam";

export function cutoff(system: SolarSystem, d: KaalDay): number {
  return system === "tamil" ? d.sunset : d.sunrise + (3 / 5) * (d.sunset - d.sunrise);
}

const sunLon = (lum: LumFn, ms: number) => lum(dateToJd(new Date(ms))).sun.lon;

/** The instant (ms) the Sun last entered the sign it occupies at `ms`. */
export function ingressBefore(lum: LumFn, ms: number): number {
  const sign = Math.floor(norm360(sunLon(lum, ms)) / 30);
  let jd = dateToJd(new Date(ms));
  for (let i = 0; i < 20; i++) {
    const s = lum(jd).sun;
    let diff = norm360(s.lon - sign * 30);
    if (diff > 180) diff -= 360;
    const step = diff / s.speed;
    jd -= step;
    if (Math.abs(step) < 1e-8) break;
  }
  return jdToDate(jd).getTime();
}

/** Sign, day of the month and the civil date of day 1, for a civil date. */
export function solarDay(
  system: SolarSystem, lum: LumFn, date: string, tz: string, kaalDay: (date: string) => KaalDay
): { sign: number; day: number; day1: string } {
  const c = cutoff(system, kaalDay(date));
  const sign = Math.floor(norm360(sunLon(lum, c)) / 30);
  const t = ingressBefore(lum, c);
  const tDate = localDate(t, tz);
  const day1 = t < cutoff(system, kaalDay(tDate)) ? tDate : addDays(tDate, 1);
  return { sign, day: daysBetween(day1, date) + 1, day1 };
}
