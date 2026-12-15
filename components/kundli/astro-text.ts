// Words shared by the Kundli and Transits screens. One language at a time:
// English mode uses true English terms, Hindi mode is pure Hindi.

import type { GrahaId } from "./planet3d";

export type Lang = "en" | "hi";

export const GRAHA_IDS: GrahaId[] = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"];

/** The engine's sign names (lib/astro/constants RASHIS_SA), in order. */
export const RASHIS_SA = [
  "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
  "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena",
];
/** Artwork file per sign under /rashi. */
export const SIGN_FILE = ["mesha", "vrishabha", "mithuna", "karka", "simha", "kanya", "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"];
export const signArt = (i: number) => `/rashi/${SIGN_FILE[((i % 12) + 12) % 12]}.webp`;

export const SIGN: Record<Lang, string[]> = {
  en: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
  hi: ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"],
};

export const PLANET: Record<Lang, Record<GrahaId, string>> = {
  en: { sun: "Sun", moon: "Moon", mars: "Mars", mercury: "Mercury", jupiter: "Jupiter", venus: "Venus", saturn: "Saturn", rahu: "North Node", ketu: "South Node" },
  hi: { sun: "सूर्य", moon: "चंद्र", mars: "मंगल", mercury: "बुध", jupiter: "गुरु", venus: "शुक्र", saturn: "शनि", rahu: "राहु", ketu: "केतु" },
};

/** Each planet's own colour: used only for the planet itself, never for blocks. */
export const PLANET_COLOR: Record<GrahaId, string> = {
  sun: "#EA580C", moon: "#0284C7", mars: "#DC2626", mercury: "#16A34A", jupiter: "#CA8A04",
  venus: "#DB2777", saturn: "#1E3A8A", rahu: "#7C3AED", ketu: "#92400E",
};

/** Sign index from any sign label the app stores ("Karka", "Cancer (Karka)", "कर्क"). */
export function signIndexFrom(label: string | null | undefined): number {
  if (!label) return -1;
  const t = label.toLowerCase();
  for (let i = 0; i < 12; i++) if (t.includes(RASHIS_SA[i].toLowerCase())) return i;
  for (let i = 0; i < 12; i++) if (t.includes(SIGN.en[i].toLowerCase())) return i;
  for (let i = 0; i < 12; i++) if (label.includes(SIGN.hi[i])) return i;
  return -1;
}
