// ============================================================================
//  DIVASYA · Calendar — regional month names and eras (pure)
//  Lunar traditions name the same lunation differently and count years from
//  different eras; Tamil and Malayalam count solar months from the Sun's
//  sidereal sign. Names are English transliterations; the translator renders
//  them in each script.
// ============================================================================

import type { RegionalDay, RegionalSystem } from "./types";

// Index 1 = Chaitra … 12 = Phalguna (index 0 unused). North uses the same
// Sanskrit forms as the Panchang screen.
const LUNAR: Record<Exclude<RegionalSystem, "tamil" | "malayalam">, string[]> = {
  north: ["", "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwina", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna"],
  gujarati: ["", "Chaitra", "Vaishakh", "Jeth", "Ashadh", "Shravan", "Bhadarvo", "Aso", "Kartak", "Magshar", "Posh", "Maha", "Fagan"],
  marathi: ["", "Chaitra", "Vaishakh", "Jyeshtha", "Ashadh", "Shravan", "Bhadrapad", "Ashwin", "Kartik", "Margashirsha", "Paush", "Magh", "Phalgun"],
  telugu: ["", "Chaitram", "Vaisakham", "Jyeshtam", "Ashadham", "Sravanam", "Bhadrapadam", "Aswayujam", "Karthikam", "Margasiram", "Pushyam", "Magham", "Phalgunam"],
  kannada: ["", "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwayuja", "Karthika", "Margashira", "Pushya", "Magha", "Phalguna"],
};

/** Index = Sun's sidereal sign (0 = Mesha). */
const TAMIL = ["Chithirai", "Vaikasi", "Aani", "Aadi", "Avani", "Purattasi", "Aippasi", "Karthigai", "Margazhi", "Thai", "Maasi", "Panguni"];
const MALAYALAM = ["Medam", "Edavam", "Mithunam", "Karkidakam", "Chingam", "Kanni", "Thulam", "Vrischikam", "Dhanu", "Makaram", "Kumbham", "Meenam"];

/** The 60-year cycle, South / Drik numbering (1 = Prabhava). */
export const SAMVATSARA = [
  "", "Prabhava", "Vibhava", "Shukla", "Pramoda", "Prajapati", "Angirasa", "Shrimukha", "Bhava", "Yuva", "Dhatri",
  "Ishvara", "Bahudhanya", "Pramathi", "Vikrama", "Vrisha", "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva", "Vyaya",
  "Sarvajit", "Sarvadhari", "Virodhi", "Vikriti", "Khara", "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi",
  "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava", "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
  "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi", "Pramadi", "Ananda", "Rakshasa", "Nala",
  "Pingala", "Kalayukti", "Siddharthi", "Raudra", "Durmati", "Dundubhi", "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya",
];
/** Samvatsara of a Shaka year (Shaka 1948 → 40 Parabhava, matching lib/panchang). */
export const samvatsaraOfShaka = (shaka: number) => SAMVATSARA[((((shaka + 11) % 60) + 60) % 60) + 1];

export const northMonth = (id: number) => LUNAR.north[id] ?? "";

/** Purnimanta month id. Krishna paksha belongs to the next month, except in an
 *  adhika lunation, which keeps its own name through both pakshas. */
export function purnimantaId(amantaId: number, paksha: "shukla" | "krishna", adhika: boolean): number {
  if (adhika || paksha === "shukla") return amantaId;
  return (amantaId % 12) + 1;
}

/** Gujarati Vikram Samvat begins at Kartika Shukla Pratipada (Bestu Varas),
 *  about seven months after the Chaitra-based count used in the North. */
export const gujaratiVikram = (amantaId: number, chaitraVikram: number) =>
  amantaId >= 8 ? chaitraVikram : chaitraVikram - 1;

export interface LunarMasa {
  amantaId: number; purnimantaId: number; adhika: boolean;
  vikram: number; shaka: number; samvatsaraId: number;
}

export function lunarRegional(system: Exclude<RegionalSystem, "tamil" | "malayalam">, m: LunarMasa): RegionalDay {
  const id = system === "north" ? m.purnimantaId : m.amantaId;
  const month = `${m.adhika ? "Adhika " : ""}${LUNAR[system][id]}`;
  const samvatsara = SAMVATSARA[m.samvatsaraId] || null;
  switch (system) {
    case "north": return { system, month, day: null, era: "Vikram Samvat", year: m.vikram, samvatsara: null };
    case "gujarati": return { system, month, day: null, era: "Vikram Samvat", year: gujaratiVikram(m.amantaId, m.vikram), samvatsara: null };
    case "marathi": return { system, month, day: null, era: "Shalivahana Shaka", year: m.shaka, samvatsara };
    default: return { system, month, day: null, era: "Shaka", year: m.shaka, samvatsara };
  }
}

/**
 * A solar regional day from the Sun's sign for the month, the day of the month,
 * and the Gregorian year in which this month's day 1 fell.
 *  Tamil: the year opens at Chithirai 1 (Mesha); Thai, Maasi and Panguni (Makara
 *  to Meena) begin in January–March and still belong to the previous April's year.
 *  Malayalam: Kollam era, the year opens at Chingam 1 (Simha); Kollam = Gregorian
 *  year of that Chingam − 824 (Chingam 2026 opens 1202).
 */
export function solarRegional(system: "tamil" | "malayalam", sign: number, day: number, day1Year: number): RegionalDay {
  if (system === "tamil") {
    const y = day1Year - (sign >= 9 ? 1 : 0);
    const shaka = y - 78;
    return { system, month: TAMIL[sign], day, era: "Shaka", year: shaka, samvatsara: samvatsaraOfShaka(shaka) };
  }
  const m = (sign - 4 + 12) % 12; // 0 = Chingam
  const y = day1Year - (m >= 5 ? 1 : 0);
  return { system, month: MALAYALAM[sign], day, era: "Kollam", year: y - 824, samvatsara: null };
}
