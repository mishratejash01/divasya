// ============================================================================
//  DIVASYA · Rashifal for every period (pure; shared by the API and the screen)
//
//  The 12 rashis, parsing whatever profile.rashi holds, the IST period keys
//  that name the cached rows in public.horoscope_periods, and the sky facts
//  the AI is grounded in. No engine or database imports: the screen bundles
//  this file, so the ephemeris sampling lives in app/api/rashifal/route.ts.
// ============================================================================

import type { GrahaId } from "./astro/types";
import { isAppLang, type AppLang } from "./i18n/langs";

export type Period = "daily" | "weekly" | "monthly" | "yearly";
export const PERIODS: Period[] = ["daily", "weekly", "monthly", "yearly"];

export interface Rashi { index: number; sa: string; en: string; glyph: string }

// ︎ asks for the text glyph: without it phones draw the signs as colour emoji
export const RASHIS: Rashi[] = [
  ["Mesha", "Aries", "♈"], ["Vrishabha", "Taurus", "♉"], ["Mithuna", "Gemini", "♊"],
  ["Karka", "Cancer", "♋"], ["Simha", "Leo", "♌"], ["Kanya", "Virgo", "♍"],
  ["Tula", "Libra", "♎"], ["Vrishchika", "Scorpio", "♏"], ["Dhanu", "Sagittarius", "♐"],
  ["Makara", "Capricorn", "♑"], ["Kumbha", "Aquarius", "♒"], ["Meena", "Pisces", "♓"],
].map(([sa, en, g], index) => ({ index, sa, en, glyph: `${g}︎` }));

// Other spellings people and older rows use, plus Devanagari. Sanskrit-family
// names are checked before English ones: "Leo (Kanya)" is a Kanya native whose
// sun-sign label was stored alongside.
const SANSKRIT_ALIASES: [string, number][] = [
  ["mesha", 0], ["mesh", 0], ["मेष", 0],
  ["vrishabha", 1], ["vrishabh", 1], ["vrishab", 1], ["vrisha", 1], ["vrushabh", 1], ["rishabh", 1], ["वृषभ", 1], ["वृष", 1],
  ["mithuna", 2], ["mithun", 2], ["मिथुन", 2],
  ["karka", 3], ["karkata", 3], ["kark", 3], ["karkataka", 3], ["कर्क", 3],
  ["simha", 4], ["simh", 4], ["singh", 4], ["सिंह", 4],
  ["kanya", 5], ["कन्या", 5],
  ["tula", 6], ["thula", 6], ["तुला", 6],
  ["vrishchika", 7], ["vrischika", 7], ["vrishchik", 7], ["vrushchik", 7], ["वृश्चिक", 7],
  ["dhanu", 8], ["dhanus", 8], ["dhanush", 8], ["धनु", 8],
  ["makara", 9], ["makar", 9], ["मकर", 9],
  ["kumbha", 10], ["kumbh", 10], ["कुंभ", 10], ["कुम्भ", 10],
  ["meena", 11], ["meen", 11], ["mina", 11], ["मीन", 11],
];
const SANSKRIT_MAP = new Map(SANSKRIT_ALIASES);
const ENGLISH_MAP = new Map(RASHIS.map((r) => [r.en.toLowerCase(), r.index]));

/** profile.rashi ("Vrishabha", "Taurus (Vrishabha)", "Taurus") or "0".."11" → index, else null. */
export function parseRashi(input: string | null | undefined): number | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return n >= 0 && n <= 11 ? n : null;
  }
  const words = raw.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  for (const w of words) if (SANSKRIT_MAP.has(w)) return SANSKRIT_MAP.get(w)!;
  for (const w of words) if (ENGLISH_MAP.has(w)) return ENGLISH_MAP.get(w)!;
  return null;
}

export function isPeriod(v: unknown): v is Period {
  return typeof v === "string" && (PERIODS as string[]).includes(v);
}

/** Missing → English; anything else must be one of the seven app languages. */
export function parseLang(v: string | null | undefined): AppLang | null {
  if (v == null || v === "") return "en";
  return isAppLang(v) ? v : null;
}

// ---------------------------------------------------------------- periods

const IST_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;
const pad = (n: number) => String(n).padStart(2, "0");
/** an IST wall-clock midnight (y, m 0-based, d) as a real instant */
const istMidnight = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - IST_MS);
const ymd = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

export interface PeriodWindow {
  period: Period;
  /** the cache key: YYYY-MM-DD, Monday's YYYY-MM-DD, YYYY-MM or YYYY */
  key: string;
  /** first instant of the period (IST midnight) */
  start: Date;
  /** first instant after the period */
  end: Date;
  /** first and last IST calendar day, inclusive */
  from: string;
  to: string;
}

/** The period containing `now`, in Indian time (UTC+5:30, no daylight saving). */
export function periodWindow(period: Period, now: Date): PeriodWindow {
  const ist = new Date(now.getTime() + IST_MS);
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = ist.getUTCDate();
  let s: [number, number, number], e: [number, number, number], key: string;
  if (period === "daily") {
    s = [y, m, d]; e = [y, m, d + 1]; key = ymd(y, m, d);
  } else if (period === "weekly") {
    const back = (ist.getUTCDay() + 6) % 7; // Monday → 0 … Sunday → 6
    s = [y, m, d - back]; e = [y, m, d - back + 7]; key = ymd(...s);
  } else if (period === "monthly") {
    s = [y, m, 1]; e = [y, m + 1, 1]; key = `${y}-${pad(m + 1)}`;
  } else {
    s = [y, 0, 1]; e = [y + 1, 0, 1]; key = String(y);
  }
  return {
    period, key,
    start: istMidnight(...s), end: istMidnight(...e),
    from: ymd(...s), to: ymd(e[0], e[1], e[2] - 1),
  };
}

const CACHE_CAP: Record<Period, number> = { daily: 3600, weekly: 6 * 3600, monthly: 12 * 3600, yearly: 86400 };

/** Shared-cache lifetime: the period's cap, but never past the period's end (the URL has no key). */
export function cacheSeconds(period: Period, now: Date): number {
  const left = Math.floor((periodWindow(period, now).end.getTime() - now.getTime()) / 1000);
  return Math.max(1, Math.min(CACHE_CAP[period], left));
}

// ---------------------------------------------------------------- sky facts

/** Whole-sign house of `sign` counted from `rashi` (the rashi itself is the 1st). */
export function houseFrom(rashi: number, sign: number): number {
  return ((sign - rashi + 12) % 12) + 1;
}

export const GRAHA_ORDER: GrahaId[] = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"];
const GRAHA_NAME: Record<GrahaId, string> = {
  sun: "Sun", moon: "Moon", mars: "Mars", mercury: "Mercury", jupiter: "Jupiter",
  venus: "Venus", saturn: "Saturn", rahu: "Rahu", ketu: "Ketu",
};
const NODES: GrahaId[] = ["rahu", "ketu"];
const NAKSHATRA_NAMES = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati",
];

export interface GrahaState { sign: number; retro: boolean; nakshatra?: number }
export interface Snapshot { at: Date; grahas: Record<GrahaId, GrahaState> }
export interface SkyEvent {
  type: "ingress" | "retro" | "direct";
  graha: GrahaId;
  from?: number;
  to?: number;
  /** the first sample that shows the change */
  at: Date;
}

/**
 * What changed between consecutive samples: sign changes, and stations
 * (turning retrograde or direct). The mean nodes always move backward, so
 * they never report a station.
 */
export function skyEvents(samples: Snapshot[], opts: { skip?: GrahaId[] } = {}): SkyEvent[] {
  const skip = new Set(opts.skip ?? []);
  const out: SkyEvent[] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    for (const g of GRAHA_ORDER) {
      if (skip.has(g)) continue;
      const x = a.grahas[g], y = b.grahas[g];
      if (!x || !y) continue;
      if (x.sign !== y.sign) out.push({ type: "ingress", graha: g, from: x.sign, to: y.sign, at: b.at });
      if (x.retro !== y.retro && !NODES.includes(g)) out.push({ type: y.retro ? "retro" : "direct", graha: g, at: b.at });
    }
  }
  return out;
}

const ordinal = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const fmtIst = (d: Date, withTime: boolean) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "long",
    ...(withTime ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
  }).format(d);

/**
 * The period's real sky, as plain facts for the prompt: where each graha sits
 * at the start (house counted from the rashi), then each change in order.
 * Monthly and yearly leave the Moon out: it changes sign every two days and
 * would drown the slower, more meaningful movements.
 */
export function describeSky(o: { rashi: number; window: PeriodWindow; start: Snapshot; events: SkyEvent[] }): string {
  const r = RASHIS[o.rashi];
  const { period } = o.window;
  const withMoon = period === "daily" || period === "weekly";
  const lines: string[] = [];
  lines.push(`Rashi: ${r.sa} (${r.en}). Houses are counted from ${r.sa} as the 1st house.`);
  lines.push(`Period: ${period}, ${fmtIst(o.window.start, false)} to ${fmtIst(new Date(o.window.end.getTime() - DAY_MS), false)} (Indian time).`);
  lines.push("Sky at the start of the period:");
  for (const g of GRAHA_ORDER) {
    if (g === "moon" && !withMoon) continue;
    const s = o.start.grahas[g];
    if (!s) continue;
    const bits = [`${GRAHA_NAME[g]} in ${RASHIS[s.sign].sa}, the ${ordinal(houseFrom(o.rashi, s.sign))} house from ${r.sa}`];
    if (g === "moon" && s.nakshatra != null) bits.push(`${NAKSHATRA_NAMES[s.nakshatra]} nakshatra`);
    if (s.retro && !NODES.includes(g)) bits.push("retrograde");
    lines.push(`- ${bits.join(", ")}`);
  }
  const events = o.events.filter((e) => withMoon || e.graha !== "moon");
  if (!events.length) {
    lines.push("No graha changes sign during the period.");
  } else {
    lines.push("Changes during the period:");
    for (const e of events) {
      const when = fmtIst(e.at, period === "daily");
      const name = GRAHA_NAME[e.graha];
      if (e.type === "ingress") {
        lines.push(`- ${when}: ${name} moves from ${RASHIS[e.from!].sa} (${ordinal(houseFrom(o.rashi, e.from!))}) into ${RASHIS[e.to!].sa} (${ordinal(houseFrom(o.rashi, e.to!))})`);
      } else {
        lines.push(`- ${when}: ${name} turns ${e.type === "retro" ? "retrograde" : "direct"}`);
      }
    }
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------- display

const atNoon = (s: string) => new Date(`${s}T12:00:00Z`);

/** "Wednesday, 2 December" · "1 – 7 December" · "December 2026" · "2026", in the reader's locale. */
export function rangeLabel(period: Period, from: string, to: string, locale: string): string {
  const f = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...o }).format(atNoon(d));
  if (period === "daily") return f(from, { weekday: "long", day: "numeric", month: "long" });
  if (period === "monthly") return f(from, { month: "long", year: "numeric" });
  if (period === "yearly") return from.slice(0, 4);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const sameMonth = sameYear && from.slice(5, 7) === to.slice(5, 7);
  if (sameMonth) return `${f(from, { day: "numeric" })} – ${f(to, { day: "numeric", month: "long" })}`;
  if (sameYear) return `${f(from, { day: "numeric", month: "long" })} – ${f(to, { day: "numeric", month: "long" })}`;
  return `${f(from, { day: "numeric", month: "long", year: "numeric" })} – ${f(to, { day: "numeric", month: "long", year: "numeric" })}`;
}
