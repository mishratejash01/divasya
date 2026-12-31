// ============================================================================
//  The pure part of the app's delight moments (lib/feel.ts show* calls):
//  streak and Punya milestones, the daily visit count, birthdays, today's
//  festival, the "shown once" flags and the small formatters the moments use.
//  No DOM and no audio, so every rule is unit tested (tests/feel-moments.test.ts).
// ============================================================================

/** Chanting streaks that earn a moment. */
export const STREAK_MILESTONES = [3, 7, 21, 40] as const;
/** App-wide Punya totals that earn a moment. */
export const PUNYA_MILESTONES = [100, 500, 1000, 5000] as const;

/** The highest milestone passed on the way from `before` to `after`, or null.
 *  Landing exactly on one counts; going down never does. */
export function crossedMilestone(before: number, after: number, list: readonly number[] = PUNYA_MILESTONES): number | null {
  if (!(after > before)) return null;
  let hit: number | null = null;
  for (const m of list) if (before < m && m <= after) hit = hit === null ? m : Math.max(hit, m);
  return hit;
}

/** A streak that just grew onto a milestone (3, 7, 21, 40), or null. */
export function streakMilestone(prev: number, next: number, list: readonly number[] = STREAK_MILESTONES): number | null {
  return next > prev && list.includes(next) ? next : null;
}

// ---- days --------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

/** A date as YYYY-MM-DD in the phone's own time zone (not UTC). */
export function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM-DD moved by n days (calendar arithmetic, no time zone involved). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2027-01-14" (or an ISO time) as "14 January". Null when it cannot be read. */
export function dayMonth(iso: string | null | undefined): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${d} ${MONTHS[mo - 1]}`;
}

// ---- the daily visit ("Day N with Divasya") -------------------------------------

export type VisitState = { last: string; n: number };

export function parseVisit(raw: string | null | undefined): VisitState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<VisitState>;
    if (typeof v?.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.last) && typeof v.n === "number" && v.n >= 1) return { last: v.last, n: Math.floor(v.n) };
  } catch { /* broken: start again */ }
  return null;
}

/**
 * Today's open, given the stored visit. Consecutive days count up; a missed
 * day starts again at 1. The banner shows on the first open of a day only,
 * and never for Day 1 (the first day ever, or the first day back).
 */
export function nextVisit(prev: VisitState | null, today: string): { state: VisitState; show: number | null } {
  if (!prev) return { state: { last: today, n: 1 }, show: null };
  if (prev.last === today) return { state: prev, show: null };
  // the clock went backwards (travel, a changed date): keep the count, say nothing
  if (prev.last > today) return { state: prev, show: null };
  const n = addDays(prev.last, 1) === today ? prev.n + 1 : 1;
  return { state: { last: today, n }, show: n >= 2 ? n : null };
}

// ---- birthdays ------------------------------------------------------------------

/** True when `today` (YYYY-MM-DD) is the birthday for a YYYY-MM-DD date of birth.
 *  A 29 February birthday is kept on 28 February in other years. */
export function isBirthday(dob: string | null | undefined, today: string): boolean {
  const b = dob?.match(/^(\d{4})-(\d{2})-(\d{2})/), t = today.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!b || !t) return false;
  if (b[2] === t[2] && b[3] === t[3]) return true;
  const y = Number(t[1]);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return b[2] === "02" && b[3] === "29" && !leap && t[2] === "02" && t[3] === "28";
}

/** The first name, for "Happy birthday, Aarav". */
export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] ?? "";

// ---- today's festival -----------------------------------------------------------

/** The festival dated today, if any (dates compared as YYYY-MM-DD). */
export function festivalToday<T extends { date: string }>(list: readonly T[], today: string): T | null {
  return list.find((f) => (f.date ?? "").slice(0, 10) === today) ?? null;
}

// ---- shown once -----------------------------------------------------------------

/** The little part of localStorage the flags need (a Map works in tests). */
export type FlagStore = { getItem(k: string): string | null; setItem(k: string, v: string): void };

const FLAG_PREFIX = "divasya:moment:";

/** The storage key for a flag: its kind and the parts that make it one occurrence
 *  (a user, a date, a milestone). Empty parts are kept as "-" so keys never merge. */
export function flagKey(kind: string, ...parts: (string | number | null | undefined)[]): string {
  return FLAG_PREFIX + [kind, ...parts.map((p) => (p === null || p === undefined || p === "" ? "-" : String(p)))].join(":");
}

/** True the first time a key is taken (and marks it), false ever after.
 *  Storage that throws (private mode) lets the moment play rather than lose it. */
export function takeOnce(store: FlagStore | null | undefined, key: string): boolean {
  if (!store) return true;
  try {
    if (store.getItem(key)) return false;
    store.setItem(key, "1");
  } catch { /* storage off */ }
  return true;
}

/** A short stable hash (for keying a moment to a profile's birth details). */
export function shortHash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

// ---- formatters ------------------------------------------------------------------

/** 1000 as "1,000" (Indian grouping, as the rest of the app). */
export const fmtCount = (n: number) => Math.round(n).toLocaleString("en-IN");

/** Which haptic ticks a count-up passes: one every `every` points.
 *  Returns how many bucket boundaries lie in (from, to]. */
export function ticksBetween(from: number, to: number, every: number): number {
  if (!(every > 0) || to <= from) return 0;
  return Math.max(0, Math.floor(to / every) - Math.floor(from / every));
}

// ---- the deities' names and portraits (as My Mandir names them) ---------------------

export const DEITY_NAMES: Readonly<Record<string, string>> = {
  krishna: "Shri Krishna", shiva: "Mahadev", hanuman: "Hanuman Ji", durga: "Maa Durga", ganesha: "Ganpati Bappa",
  lakshmi: "Maa Lakshmi", vishnu: "Shri Vishnu", ram: "Shri Ram", saraswati: "Maa Saraswati", surya: "Surya Dev",
  shani: "Shani Dev", kartikeya: "Kartikeya", radhakrishna: "Radha-Krishna",
};

/** A deity's name and painted portrait (public/spot/deity-<id>.webp); Krishna when unknown. */
export function deityFor(id: string | null | undefined): { name: string; art: string } {
  const k = id && DEITY_NAMES[id] ? id : "krishna";
  return { name: DEITY_NAMES[k], art: `/spot/deity-${k}.webp` };
}
