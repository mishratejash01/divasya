// ============================================================================
//  DIVASYA · Calendar — which civil day an observance is kept on
//  Pure over plain numbers (ms instants), so the grid and search share one
//  resolver and the rules can be tested without the ephemeris. Every rule was
//  checked against Drik Panchang's 2026 New Delhi lists (tests/calendar.test.ts).
// ============================================================================

import { OBSERVANCE_INFO, type ObservanceId } from "./types";

/** One civil day's anchors. nextSunrise closes the panchang day (sunrise → sunrise). */
export interface KaalDay {
  date: string;            // YYYY-MM-DD in the calendar's tz
  weekday: number;         // 0 = Sunday
  sunrise: number; sunset: number; nextSunrise: number;
  moonrise: number | null; // within this civil day, else null
}

/** One run of a tithi: number 1–30 and its true start/end. */
export interface Occurrence { num: number; start: number; end: number }

export interface Resolved {
  observedOn: string;
  tithiDate: string;
  alt?: { date: string; note: string };
}

const MIN = 60_000;
const GHATI = 24 * MIN;
const ARUNODAYA = 4 * GHATI; // dawn: four ghatis (96 min) before sunrise

/** Which tithi numbers each observance follows. */
export const OBSERVANCE_TITHIS: Record<ObservanceId, number[]> = {
  ekadashi: [11, 26], pradosh: [13, 28], purnima: [15], amavasya: [30],
  sankashti: [19], vinayaka: [4], shivaratri: [29], kalashtami: [23],
};

// Day windows. Pradosh kaal = the first 3 of the night's 15 muhurtas (matches
// Drik's printed window, e.g. 17:35–20:19 on 2026-01-01); madhyahna = the middle
// fifth of daylight (Drik's Ganesha "midday" window); nishita = the 8th night
// muhurta, whose centre is the midpoint of sunset and the next sunrise.
export const pradoshWindow = (d: KaalDay): [number, number] => [d.sunset, d.sunset + (d.nextSunrise - d.sunset) / 5];
export const madhyahnaWindow = (d: KaalDay): [number, number] => {
  const L = d.sunset - d.sunrise;
  return [d.sunrise + (2 * L) / 5, d.sunrise + (3 * L) / 5];
};
export const nishita = (d: KaalDay): number => (d.sunset + d.nextSunrise) / 2;

const inside = (t: number, o: Occurrence) => t >= o.start && t < o.end;
const overlap = ([a, b]: [number, number], o: Occurrence) => Math.max(0, Math.min(b, o.end) - Math.max(a, o.start));

/** Days whose sunrise falls inside the tithi (two when it is vriddhi, none when kshaya). */
const udayaDays = (o: Occurrence, days: KaalDay[]) => days.filter((d) => inside(d.sunrise, o));
/** The panchang day (sunrise → next sunrise) in which the tithi begins. */
const beginDay = (o: Occurrence, days: KaalDay[]) => days.find((d) => o.start >= d.sunrise && o.start < d.nextSunrise);

/** The tithi's own date: current at sunrise, or (kshaya) the day it begins in. */
export function tithiDay(o: Occurrence, days: KaalDay[]): KaalDay | undefined {
  return udayaDays(o, days)[0] ?? beginDay(o, days);
}

/** The day with the largest overlap between its window and the tithi; ties go to the earlier day. */
function mostOverlap(o: Occurrence, days: KaalDay[], win: (d: KaalDay) => [number, number]): KaalDay | undefined {
  let best: KaalDay | undefined, bestMs = 0;
  for (const d of days) {
    const ms = overlap(win(d), o);
    if (ms > bestMs) { best = d; bestMs = ms; }
  }
  return best;
}

export function resolveObservance(id: ObservanceId, o: Occurrence, days: KaalDay[]): Resolved | null {
  const own = tithiDay(o, days);
  if (!own) return null;
  const done = (d: KaalDay | undefined, alt?: Resolved["alt"]): Resolved | null =>
    d ? { observedOn: d.date, tithiDate: own.date, ...(alt ? { alt } : {}) } : null;
  const next = (d: KaalDay) => days[days.indexOf(d) + 1];

  switch (id) {
    // Udaya tithi. Vriddhi (two sunrises): if Dashami still ran at the first
    // day's arunodaya the first day is dashami-viddha and the second is kept
    // (Drik's Padmini Ekadashi 2026-05-27); otherwise the first, with the
    // second for those who keep the later fast. Kshaya: the day it begins,
    // with Gauna/Vaishnava on the next (Drik 2026-07-10/11, 11-20/21).
    case "ekadashi": {
      const u = udayaDays(o, days);
      if (u.length >= 2) {
        if (o.start > u[0].sunrise - ARUNODAYA) return done(u[1]);
        return done(u[0], { date: u[1].date, note: "Second day, kept by Vaishnavas and those who fast both days" });
      }
      if (u.length === 1) return done(u[0]);
      const b = beginDay(o, days);
      const n = b && next(b);
      return done(b, n ? { date: n.date, note: "Gauna and Vaishnava Ekadashi" } : undefined);
    }
    // Trayodashi in pradosh kaal (after sunset); the evening with the most of it.
    case "pradosh":
      return done(mostOverlap(o, days, pradoshWindow) ?? own);
    // Purnima and Amavasya are marked on the day they are current at sunrise.
    case "purnima":
    case "amavasya":
      return done(own);
    // Krishna Chaturthi current at moonrise (the fast is broken on seeing the moon).
    case "sankashti":
      return done(days.find((d) => d.moonrise != null && inside(d.moonrise, o)) ?? own);
    // Shukla Chaturthi in madhyahna; if it misses every midday, the day it begins
    // (Drik: "might be observed on Tritiya").
    case "vinayaka":
      return done(mostOverlap(o, days, madhyahnaWindow) ?? beginDay(o, days));
    // Krishna Chaturdashi at nishita, the night of the civil day before midnight.
    case "shivaratri":
      return done(days.find((d) => inside(nishita(d), o)) ?? mostOverlap(o, days, (d) => [d.sunset, d.nextSunrise]) ?? own);
    // Krishna Ashtami must prevail during the night: on its udaya day it must
    // last one ghati past the end of pradosh kaal, else the fast moves to the
    // previous day (Drik, after Vratraj).
    case "kalashtami": {
      const t = pradoshWindow(own)[1] + GHATI;
      if (inside(t, o)) return done(own);
      const prev = days[days.indexOf(own) - 1];
      return done(prev ?? own);
    }
  }
}

// ---------------------------------------------------------------- names

const VAARA_PREFIX = ["Ravi", "Soma", "Bhauma", "Budha", "Guru", "Shukra", "Shani"];

// Ekadashi names: Shukla by the amanta month, Krishna by the purnimanta month
// (= next amanta month); the adhika lunation has its own pair. Matches all 24
// names in Drik's 2026 list.
const SHUKLA_EKADASHI = ["", "Kamada", "Mohini", "Nirjala", "Devshayani", "Shravana Putrada", "Parsva", "Papankusha", "Devutthana", "Mokshada", "Pausha Putrada", "Jaya", "Amalaki"];
const KRISHNA_EKADASHI = ["", "Papamochani", "Varuthini", "Apara", "Yogini", "Kamika", "Aja", "Indira", "Rama", "Utpanna", "Saphala", "Shattila", "Vijaya"];

export function observanceName(
  id: ObservanceId, weekday: number, masa: { amantaId: number; adhika: boolean }, num: number
): string {
  switch (id) {
    case "ekadashi": {
      const shukla = num <= 15;
      const name = masa.adhika
        ? (shukla ? "Padmini" : "Parama")
        : shukla ? SHUKLA_EKADASHI[masa.amantaId] : KRISHNA_EKADASHI[(masa.amantaId % 12) + 1];
      return name ? `${name} Ekadashi` : "Ekadashi";
    }
    case "pradosh": return `${VAARA_PREFIX[weekday]} Pradosh`;
    case "amavasya": return weekday === 1 ? "Somvati Amavasya" : weekday === 6 ? "Shani Amavasya" : "Amavasya";
    default: return OBSERVANCE_INFO[id].label;
  }
}
