/**
 * Mood Analysis signals: only what Divasya can truly read or keep on this
 * device. Nothing here talks to a health or sleep app.
 *
 *   checkins  each mood check-in is kept in a history (divasya:mood-log)
 *   time      the hour of the check-in is kept with it
 *   panchang  that day's tithi and nakshatra (from /api/panchang) are kept with it
 *   journal   whether a Soul Journal page was written that day (divasya:journal)
 *
 * The other three ride on a check-in, so they only count while check-ins are on.
 */
export type SignalId = "checkins" | "time" | "panchang" | "journal";
export type Signals = Record<SignalId, boolean> & { connected: boolean };

const KEY = "divasya:mood-signals";
const LOG = "divasya:mood-log";
const LOG_MAX = 400;

export const DEFAULT_SIGNALS: Signals = { connected: false, checkins: true, time: true, panchang: true, journal: false };

export function loadSignals(): Signals {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (v && typeof v === "object") return { ...DEFAULT_SIGNALS, ...v };
  } catch {}
  return { ...DEFAULT_SIGNALS };
}

export function saveSignals(s: Signals) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

export type MoodLogEntry = { date: string; mood: string; hour?: number; tithi?: string; nakshatra?: string; journal?: boolean };

function journaledToday(now: Date): boolean {
  try {
    const list = JSON.parse(localStorage.getItem("divasya:journal") || "[]") as { date?: string }[];
    const day = now.toDateString();
    return Array.isArray(list) && list.some((e) => !!e?.date && new Date(e.date).toDateString() === day);
  } catch {
    return false;
  }
}

/** Keep one check-in with the signals that are switched on. Today's earlier check-in is replaced. */
export async function logCheckIn(mood: string, date: string, coords: { lat: number; lon: number; tz: string }) {
  const sig = loadSignals();
  if (!sig.connected || !sig.checkins) return;
  const now = new Date();
  const entry: MoodLogEntry = { date, mood };
  if (sig.time) entry.hour = now.getHours();
  if (sig.journal) entry.journal = journaledToday(now);
  if (sig.panchang) {
    try {
      const r = await fetch(`/api/panchang?lat=${coords.lat}&lon=${coords.lon}&tz=${encodeURIComponent(coords.tz)}`);
      const d = await r.json();
      if (d?.home) { entry.tithi = d.home.tithiDisplay; entry.nakshatra = d.home.nakshatra; }
    } catch { /* offline: keep the check-in without it */ }
  }
  try {
    const list = (JSON.parse(localStorage.getItem(LOG) || "[]") as MoodLogEntry[]).filter((e) => e.date !== date);
    list.push(entry);
    localStorage.setItem(LOG, JSON.stringify(list.slice(-LOG_MAX)));
  } catch {}
}
