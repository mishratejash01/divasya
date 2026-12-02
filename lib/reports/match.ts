// ============================================================================
//  DIVASYA · Reports — one compatibility result for the screen and the PDF
//  Guna Milan (lib/matching, unchanged) on the two Moons, plus the readings
//  the 36-point total hides: why Nadi or Bhakoot scored zero and whether a
//  classical exception applies, and Mangal dosha for each person and the pair.
//  Pure over two computed kundlis; geocoding lives in resolve.ts.
// ============================================================================

import type { Kundli } from "../kundli/index";
import { gunaMilan } from "../matching/index";
import { mangalDosha, mangalPair, type MangalResult, type MangalPairStatus } from "../matching/mangal";
import { NAKSHATRAS, RASHIS_SA } from "../astro/constants";
import type { BirthInput } from "./input";

const mod = (x: number, n: number) => ((x % n) + n) % n;

export type Nadi = "adi" | "madhya" | "antya";
// Nadi runs adi, madhya, antya, antya, madhya, adi through the nakshatras and
// repeats every six (Ashwini = adi). Tested against the Guna Milan table.
const NADI_CYCLE: Nadi[] = ["adi", "madhya", "antya", "antya", "madhya", "adi"];
export const nadiOf = (nakshatra: number): Nadi => NADI_CYCLE[mod(nakshatra, 6)];

export interface MoonPos { rashi: number; nakshatra: number; pada: number }

export type NadiException = "same_rashi" | "same_nakshatra_other_rashi" | "same_nakshatra_other_pada";
export interface NadiReading { groom: Nadi; bride: Nadi; dosha: boolean; exception: NadiException | null }

/**
 * Same nadi is the dosha. The texts relax it when the Moons share a rashi
 * but not a nakshatra, share a nakshatra that straddles two rashis, or share
 * a nakshatra in different padas. Identical Moons keep the dosha.
 */
export function nadiAnalysis(groom: MoonPos, bride: MoonPos): NadiReading {
  const g = nadiOf(groom.nakshatra), b = nadiOf(bride.nakshatra);
  const dosha = g === b;
  let exception: NadiException | null = null;
  if (dosha) {
    if (groom.nakshatra === bride.nakshatra) {
      if (groom.rashi !== bride.rashi) exception = "same_nakshatra_other_rashi";
      else if (groom.pada !== bride.pada) exception = "same_nakshatra_other_pada";
    } else if (groom.rashi === bride.rashi) {
      exception = "same_rashi";
    }
  }
  return { groom: g, bride: b, dosha, exception };
}

const LORD = ["mars", "venus", "mercury", "moon", "sun", "mercury", "venus", "mars", "jupiter", "saturn", "saturn", "jupiter"];
// Naisargika friendships that run both ways among the sign lords.
const MUTUAL_FRIENDS = new Set(["moon|sun", "mars|sun", "jupiter|sun", "jupiter|mars", "mercury|venus", "saturn|venus"]);
const DOSHA_PAIRS = new Set(["2/12", "12/2", "5/9", "9/5", "6/8", "8/6"]);

export interface BhakootReading { pair: string; dosha: boolean; cancelled: boolean; reason: "same_lord" | "friendly_lords" | null }

/** Moon-sign distance groom→bride / bride→groom; 2/12, 5/9 and 6/8 are the dosha. */
export function bhakootAnalysis(groomRashi: number, brideRashi: number): BhakootReading {
  const pair = `${mod(brideRashi - groomRashi, 12) + 1}/${mod(groomRashi - brideRashi, 12) + 1}`;
  const dosha = DOSHA_PAIRS.has(pair);
  const a = LORD[mod(groomRashi, 12)], b = LORD[mod(brideRashi, 12)];
  const reason = !dosha ? null : a === b ? "same_lord" : MUTUAL_FRIENDS.has([a, b].sort().join("|")) ? "friendly_lords" : null;
  return { pair, dosha, cancelled: reason != null, reason };
}

export interface PersonChart { input: BirthInput; placeLabel: string; kundli: Kundli }

export interface PersonSummary {
  name: string;
  dob: string;
  tob: string | null;
  place: string;
  approximate: boolean;
  lagna: { sign: string; index: number };
  moon: { rashi: string; rashiIndex: number; nakshatra: string; nakshatraIndex: number; pada: number };
}

export function personSummary(p: PersonChart): PersonSummary {
  const k = p.kundli;
  return {
    name: p.input.name,
    dob: p.input.dob,
    tob: p.input.tob,
    place: p.placeLabel,
    approximate: !p.input.tob,
    lagna: { sign: RASHIS_SA[k.chart.lagnaSign], index: k.chart.lagnaSign },
    moon: { rashi: RASHIS_SA[k.moonSign], rashiIndex: k.moonSign, nakshatra: NAKSHATRAS[k.moonNakshatra], nakshatraIndex: k.moonNakshatra, pada: k.moonPada },
  };
}

export type KootaId = "varna" | "vashya" | "tara" | "yoni" | "graha_maitri" | "gana" | "bhakoot" | "nadi";
export type Verdict = "excellent" | "very_good" | "acceptable" | "not_recommended";

export interface MatchResult {
  groom: PersonSummary;
  bride: PersonSummary;
  kootas: { id: KootaId; koota: string; points: number; max: number }[];
  total: number;
  max: 36;
  verdict: Verdict;
  nadi: NadiReading;
  bhakoot: BhakootReading;
  mangal: { groom: MangalResult; bride: MangalResult; pair: { status: MangalPairStatus; compatible: boolean } };
  precision: string;
}

const VERDICT: Record<string, Verdict> = {
  Excellent: "excellent", "Very good": "very_good", Acceptable: "acceptable", "Not recommended": "not_recommended",
};

function mangalOf(p: PersonChart): MangalResult {
  const g = p.kundli.chart.grahas;
  // Unknown birth time: the noon Lagna is a guess, so it is left out.
  return mangalDosha({ mars: g.mars.sign, lagna: p.input.tob ? p.kundli.chart.lagnaSign : null, moon: g.moon.sign, venus: g.venus.sign });
}

export function analyseMatch(groom: PersonChart, bride: PersonChart): MatchResult {
  const gk = groom.kundli, bk = bride.kundli;
  const report = gunaMilan({ rashi: gk.moonSign, nakshatra: gk.moonNakshatra }, { rashi: bk.moonSign, nakshatra: bk.moonNakshatra });
  const mg = mangalOf(groom), mb = mangalOf(bride);
  return {
    groom: personSummary(groom),
    bride: personSummary(bride),
    kootas: report.kootas.map((k) => ({
      id: k.koota.toLowerCase().replace(/\s+/g, "_") as KootaId,
      koota: k.koota, points: k.points, max: k.max,
    })),
    total: report.total,
    max: 36,
    verdict: VERDICT[report.verdict] ?? "acceptable",
    nadi: nadiAnalysis(
      { rashi: gk.moonSign, nakshatra: gk.moonNakshatra, pada: gk.moonPada },
      { rashi: bk.moonSign, nakshatra: bk.moonNakshatra, pada: bk.moonPada },
    ),
    bhakoot: bhakootAnalysis(gk.moonSign, bk.moonSign),
    mangal: { groom: mg, bride: mb, pair: mangalPair(mg, mb) },
    precision: gk.meta.precision,
  };
}
