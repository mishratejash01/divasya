// ============================================================================
//  DIVASYA · Muhurta — personal layer from the Kundli
//  The general muhurta engine scores a day by its panchang alone. A day is
//  only good for *you* if it also has Tara bala (the day's nakshatra counted
//  from your janma nakshatra) and Chandra bala (the day's Moon sign counted
//  from your janma rashi). This adjusts the engine's score with both.
// ============================================================================

import type { MuhurtaDay } from "./index";

export const TARA_NAMES = [
  "Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhaka", "Vadha", "Mitra", "Param Mitra",
];
const BAD_TARA = new Set([3, 5, 7]);
const GOOD_CHANDRA = new Set([1, 3, 6, 7, 10, 11]);

export interface Tara { count: number; tara: number; name: string; good: boolean }
export interface Chandra { house: number; good: boolean }
export type PersonalDay = MuhurtaDay & { tara: Tara; chandra: Chandra };

const mod = (x: number, n: number) => ((x % n) + n) % n;

/** Count janma → day nakshatra inclusively (1–27), then fold into the nine taras. */
export function taraBala(janmaNakshatra: number, dayNakshatra: number): Tara {
  const count = mod(dayNakshatra - janmaNakshatra, 27) + 1;
  const tara = ((count - 1) % 9) + 1;
  return { count, tara, name: TARA_NAMES[tara - 1], good: !BAD_TARA.has(tara) };
}

/** House of the day's Moon sign counted from the janma rashi (1–12). */
export function chandraBala(janmaRashi: number, dayMoonRashi: number): Chandra {
  const house = mod(dayMoonRashi - janmaRashi, 12) + 1;
  return { house, good: GOOD_CHANDRA.has(house) };
}

/** Same thresholds as findMuhurta, so a personal score reads on the same scale. */
export function ratingFor(score: number): MuhurtaDay["rating"] {
  return score >= 75 ? "excellent" : score >= 60 ? "good" : score >= 45 ? "neutral" : "avoid";
}

// Weights: an unfavourable tara or Moon weighs more than a favourable one
// helps, and the 8th Moon (Chandrashtama) most of all, as tradition holds.
const TARA_GOOD = 6, TARA_BAD = -12;
const CHANDRA_GOOD = 6, CHANDRA_BAD = -8, CHANDRASHTAMA = -15;

export function applyPersonal(day: MuhurtaDay, tara: Tara, chandra: Chandra): PersonalDay {
  let score = day.score + (tara.good ? TARA_GOOD : TARA_BAD);
  score += chandra.good ? CHANDRA_GOOD : chandra.house === 8 ? CHANDRASHTAMA : CHANDRA_BAD;
  score = Math.max(0, Math.min(100, score));
  const reasons = [
    ...day.reasons,
    `Tara bala: ${tara.name} (${tara.good ? "favourable" : "unfavourable"})`,
    chandra.house === 8
      ? "Chandra bala: Moon in house 8 from your rashi (Chandrashtama, avoid)"
      : `Chandra bala: Moon in house ${chandra.house} from your rashi (${chandra.good ? "favourable" : "unfavourable"})`,
  ];
  return { ...day, score, rating: ratingFor(score), reasons, tara, chandra };
}

/** Best first; on a tie the earlier date, which is the more useful one. */
export function rankPersonal(days: PersonalDay[]): PersonalDay[] {
  return [...days].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
}
