// ============================================================================
//  DIVASYA · Reports — words shared by the matching screen and the PDF
//  Pure data, no pdf-lib: the screen imports it into the client bundle.
// ============================================================================

import type { MangalResult } from "../matching/mangal";
import type { KootaId, Verdict } from "./match";

/** What each koota looks at, in plain words. */
export const KOOTA_MEANING: Record<KootaId, string> = {
  varna: "Spiritual outlook, and how each approaches work and duty.",
  vashya: "Mutual attraction, and how naturally each draws the other.",
  tara: "Birth-star harmony: luck and well-being in each other's company.",
  yoni: "Physical and intimate compatibility, read from the nakshatra animals.",
  graha_maitri: "Mental wavelength: friendship between the lords of the two Moon signs.",
  gana: "Temperament: deva (gentle), manushya (human) or rakshasa (fierce).",
  bhakoot: "Love, family welfare and money, from the distance between the Moon signs.",
  nadi: "Health and children, from the constitution of each birth nakshatra.",
};

/** The verdict's title and one line under it. */
export const VERDICT_COPY: Record<Verdict, [string, string]> = {
  excellent: ["Excellent match", "A rare, very strong agreement between the two Moons."],
  very_good: ["Very good match", "Strong agreement across most of the eight kootas."],
  acceptable: ["Acceptable match", "18 of 36 or more is the traditional threshold for a match."],
  not_recommended: ["Below the traditional threshold", "Under 18 of 36. A jyotishi would look closely at both full charts."],
};

export const NADI_NAME = { adi: "Adi (vata)", madhya: "Madhya (pitta)", antya: "Antya (kapha)" } as const;

/** Points as printed: 17.5 stays 17.5, 6 stays 6. */
export const fmtPts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

const LORD_NAME: Record<string, string> = {
  mars: "Mars", venus: "Venus", mercury: "Mercury", moon: "the Moon", sun: "the Sun", jupiter: "Jupiter", saturn: "Saturn",
};
const RASHI_LORD = ["mars", "venus", "mercury", "moon", "sun", "mercury", "venus", "mars", "jupiter", "saturn", "saturn", "jupiter"];

/** The lord of a Moon sign (0 = Mesha), as written in a sentence. */
export const moonLord = (rashiIndex: number) => LORD_NAME[RASHI_LORD[((rashiIndex % 12) + 12) % 12]];

/** One person's Mangal dosha in a few words. */
export function mangalLabel(m: MangalResult): string {
  if (m.cancellation === "own_sign") return "Cancelled: Mars in its own sign";
  if (m.cancellation === "exalted") return "Cancelled: Mars exalted";
  if (m.manglik) return `Present (${m.strength} of ${m.lagnaKnown ? 3 : 2})`;
  return "Not present";
}
