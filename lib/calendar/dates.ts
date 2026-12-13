// Civil-date helpers in a given IANA zone. A calendar date is a "YYYY-MM-DD"
// string; instants are ms. Noon is used as a day's handle because it is never
// skipped or doubled by a DST change.
import { DateTime } from "luxon";

export const isoDate = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function addDays(date: string, n: number): string {
  return DateTime.fromISO(date, { zone: "utc" }).plus({ days: n }).toISODate()!;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** The civil date of an instant in tz. */
export const localDate = (ms: number, tz: string) => DateTime.fromMillis(ms, { zone: tz }).toISODate()!;

/** Local midnight and noon of a civil date in tz, as instants. */
export const localMidnight = (date: string, tz: string) => DateTime.fromISO(date, { zone: tz }).startOf("day").toMillis();
export const localNoon = (date: string, tz: string) => DateTime.fromISO(date, { zone: tz }).set({ hour: 12 }).toMillis();

/** 0 = Sunday, from the civil date alone. */
export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const isValidZone = (tz: string) => DateTime.local().setZone(tz).isValid;
