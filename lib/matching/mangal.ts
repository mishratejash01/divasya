// ============================================================================
//  DIVASYA · Matching — Mangal (Kuja) dosha
//  Mars's house counted from three references: Lagna, Moon and Venus. Houses
//  1, 2, 4, 7, 8 and 12 carry the dosha. Including the 2nd is the South
//  Indian convention (North Indian lists usually leave it out); we follow the
//  stricter list so nobody is told "clear" by one school and "manglik" by
//  another. Signs are 0 = Mesha … 11 = Meena; houses are whole-sign.
// ============================================================================

export type MangalRef = "lagna" | "moon" | "venus";

export const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12] as const;
const REFS: MangalRef[] = ["lagna", "moon", "venus"];

export interface MangalInput {
  mars: number;
  /** null when the birth time is unknown: a noon Lagna would be a guess */
  lagna: number | null;
  moon: number;
  venus: number;
}

export interface MangalResult {
  /** Mars's house counted from each reference (1..12), null if unknown */
  houses: Record<MangalRef, number | null>;
  triggered: MangalRef[];
  /** how many references put Mars in a dosha house, 0..3 */
  strength: 0 | 1 | 2 | 3;
  /** a dosha is present but Mars's own dignity removes it */
  cancelled: boolean;
  cancellation: "own_sign" | "exalted" | null;
  /** the dosha stands: present and not cancelled */
  manglik: boolean;
  lagnaKnown: boolean;
}

const MESHA = 0, VRISHCHIKA = 7, MAKARA = 9;

const houseFrom = (ref: number, mars: number) => ((((mars - ref) % 12) + 12) % 12) + 1;

export function mangalDosha(c: MangalInput): MangalResult {
  const houses: Record<MangalRef, number | null> = {
    lagna: c.lagna == null ? null : houseFrom(c.lagna, c.mars),
    moon: houseFrom(c.moon, c.mars),
    venus: houseFrom(c.venus, c.mars),
  };
  const triggered = REFS.filter((r) => {
    const h = houses[r];
    return h != null && (MANGAL_HOUSES as readonly number[]).includes(h);
  });
  const strength = triggered.length as MangalResult["strength"];

  // Mars strong in its own sign or exaltation does not harm the marriage
  // houses; only reported when there was a dosha to cancel.
  const dignity: MangalResult["cancellation"] =
    c.mars === MESHA || c.mars === VRISHCHIKA ? "own_sign" : c.mars === MAKARA ? "exalted" : null;
  const cancelled = strength > 0 && dignity != null;

  return {
    houses,
    triggered,
    strength,
    cancelled,
    cancellation: cancelled ? dignity : null,
    manglik: strength > 0 && !cancelled,
    lagnaKnown: c.lagna != null,
  };
}

export type MangalPairStatus = "clear" | "mutual" | "groom_only" | "bride_only";

/**
 * Pair verdict. Two manglik charts cancel each other; a dosha on one side
 * only is the mismatch the tradition warns about.
 */
export function mangalPair(groom: MangalResult, bride: MangalResult): { status: MangalPairStatus; compatible: boolean } {
  if (groom.manglik && bride.manglik) return { status: "mutual", compatible: true };
  if (groom.manglik) return { status: "groom_only", compatible: false };
  if (bride.manglik) return { status: "bride_only", compatible: false };
  return { status: "clear", compatible: true };
}
