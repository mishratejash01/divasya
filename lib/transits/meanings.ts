// ============================================================================
//  DIVASYA · Transits — what the events mean, in plain words
//  Static, client-safe text for the Transits screen (no engine imports). Each
//  visible phrase is one whole string so the interface translator can match
//  it. Gentle on purpose: tendencies and suggestions, never fear or promises.
// ============================================================================

import type { TransitGrahaId } from "./index";

export const RASHI_NAMES = [
  "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
  "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena",
];
export const RASHI_EN = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];

// Spellings people and older profiles use. Longest first within a sign is
// not needed: each pattern is anchored to a word start, and "vrishab" /
// "vrishch" never overlap.
const RASHI_PATTERNS: [number, RegExp][] = [
  [0, /\b(mesha?|aries)\b/i],
  [1, /\b(vrishabha?|vrushabha?|vrishabh|taurus)\b/i],
  [2, /\b(mithuna?|gemini)\b/i],
  [3, /\b(karka?|karkata?|kataka|cancer)\b/i],
  [4, /\b(simha|singh|sinha|leo)\b/i],
  [5, /\b(kanya|virgo)\b/i],
  [6, /\b(tula|libra)\b/i],
  [7, /\b(vrishchika?|vrischika?|vrushchika?|scorpio)\b/i],
  [8, /\b(dhanu|dhanus|sagittarius)\b/i],
  [9, /\b(makara?|capricorn)\b/i],
  [10, /\b(kumbha?|aquarius)\b/i],
  [11, /\b(meena?|pisces)\b/i],
];

/** Profile rashi text ("Simha (Leo)", "Taurus (Vrishabha)", "Meen") → 0–11, or null. */
export function parseRashi(s: string | null | undefined): number | null {
  if (!s) return null;
  for (const [i, re] of RASHI_PATTERNS) if (re.test(s)) return i;
  return null;
}

/** House a sign falls in, counted from the Moon sign (the sign itself is the 1st). */
export const houseFromMoon = (moonSign: number, sign: number): number => ((((sign - moonSign) % 12) + 12) % 12) + 1;

// Classical gochara: the houses from the Moon where each graha's transit is
// read as supportive (Phaladeepika ch. 26). Elsewhere it asks for care.
const GOCHARA_GOOD: Record<TransitGrahaId, number[]> = {
  sun: [3, 6, 10, 11],
  mars: [3, 6, 11],
  mercury: [2, 4, 6, 8, 10, 11],
  jupiter: [2, 5, 7, 9, 11],
  venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  saturn: [3, 6, 11],
  rahu: [3, 6, 11],
  ketu: [3, 6, 11],
};
export const gocharaSupportive = (g: TransitGrahaId, house: number): boolean => GOCHARA_GOOD[g].includes(house);

export const GRAHA_NAME: Record<TransitGrahaId, { name: string; sa: string }> = {
  sun: { name: "Sun", sa: "Surya" },
  mars: { name: "Mars", sa: "Mangal" },
  mercury: { name: "Mercury", sa: "Budh" },
  jupiter: { name: "Jupiter", sa: "Guru" },
  venus: { name: "Venus", sa: "Shukra" },
  saturn: { name: "Saturn", sa: "Shani" },
  rahu: { name: "Rahu", sa: "Rahu" },
  ketu: { name: "Ketu", sa: "Ketu" },
};

/** One line on what a graha changing sign generally brings. */
export const INGRESS_TEXT: Record<TransitGrahaId, string> = {
  sun: "The Sun's monthly move shifts where attention, confidence and recognition gather for the next month.",
  mars: "Mars brings fresh energy and drive to new matters for about six weeks; steady effort works better than haste.",
  mercury: "Mercury turns thinking, talks, trade and paperwork toward new themes for a few weeks.",
  jupiter: "Jupiter's yearly step widens hope, learning and good counsel in a new area of life.",
  venus: "Venus moves the mood of love, comfort, art and harmony to a new place for about a month.",
  saturn: "Saturn's slow step sets the tone for duty, patience and steady work for about two and a half years.",
  rahu: "Rahu's shift, about every eighteen months, turns ambition and curiosity toward new interests.",
  ketu: "Ketu's shift, together with Rahu, invites letting go and quiet reflection in a new area.",
};

/** What a sign colours, for any graha passing through it. */
export const SIGN_TEXT: string[] = [
  "In Mesha the tone is bold, quick and pioneering.",
  "In Vrishabha the tone is steady, practical and pleasure loving.",
  "In Mithuna the tone is curious, talkative and versatile.",
  "In Karka the tone is caring, emotional and home centred.",
  "In Simha the tone is warm, proud and expressive.",
  "In Kanya the tone is careful, helpful and detail minded.",
  "In Tula the tone is fair, social and balance seeking.",
  "In Vrishchika the tone is deep, private and determined.",
  "In Dhanu the tone is hopeful, principled and adventurous.",
  "In Makara the tone is disciplined, patient and ambitious.",
  "In Kumbha the tone is thoughtful, social and forward looking.",
  "In Meena the tone is gentle, devotional and imaginative.",
];

/** Houses 1–12 counted from the Moon sign: the area of life a transit touches. */
export const HOUSE_TEXT: string[] = [
  "Self, health and how you carry yourself.",
  "Family, savings and the way you speak.",
  "Courage, siblings, short journeys and your own efforts.",
  "Home, mother, inner peace and comforts.",
  "Children, studies, creativity and good judgement.",
  "Work, daily routine, health habits and overcoming obstacles.",
  "Partnership, marriage and dealings with others.",
  "Change, research, shared resources and what is hidden.",
  "Fortune, teachers, faith and long journeys.",
  "Career, duty and your standing in the world.",
  "Gains, friends, networks and hopes fulfilled.",
  "Rest, expenses, faraway places and spiritual life.",
];

/** How to read a transit's tone through a house, by classical gochara. */
export const TONE_TEXT = {
  supportive: "Traditionally a supportive placement: a good time to move these matters forward.",
  careful: "Traditionally a placement that asks for patience: go gently and take care with these matters.",
};

/** Retrograde notes, Mars to Saturn. */
export const RETRO_TEXT: Partial<Record<TransitGrahaId, string>> = {
  mars: "Mars retrograde: energy turns inward. A time to finish old tasks and keep temper and risk in check, rather than start fights or ventures.",
  mercury: "Mercury retrograde: a time to review, re-read and reconnect. Double check messages, travel plans and documents.",
  jupiter: "Jupiter retrograde: a time to revisit beliefs, studies and advice already received, and let wisdom ripen.",
  venus: "Venus retrograde: old feelings and friendships may return. Reflect on what you value before big purchases or commitments.",
  saturn: "Saturn retrograde: unfinished duties come back for attention. Patient effort on pending work is well rewarded.",
};

/** When a graha turns direct again. */
export const DIRECT_TEXT: Partial<Record<TransitGrahaId, string>> = {
  mars: "Mars turns direct: plans held back can move again, steadily.",
  mercury: "Mercury turns direct: talks and paperwork become easier to settle.",
  jupiter: "Jupiter turns direct: growth and guidance flow forward again.",
  venus: "Venus turns direct: matters of the heart and comfort feel clearer.",
  saturn: "Saturn turns direct: slow work begins to show its results.",
};

/** Graha Yuti: what two grahas together in a sign tend to bring. */
export const YUTI_TEXT = "When grahas share a sign their themes blend: the sign and the house it touches become a busy, important area for a while.";

const PAIR_TEXT: Record<string, string> = {
  "mercury-sun": "Sun with Mercury (Budhaditya yoga): a good blend for clear thinking, study and speaking well.",
  "jupiter-venus": "Jupiter with Venus: two benefics together, kind to harmony, learning and celebrations.",
  "mars-saturn": "Mars with Saturn: drive meets restraint. Patience and care with machinery and tempers serve well.",
  "jupiter-rahu": "Jupiter with Rahu (Guru Chandala): a time to choose advisers carefully and stay close to your values.",
  "rahu-sun": "Sun with Rahu: a time to stay humble and keep matters of reputation and health in good order.",
  "ketu-sun": "Sun with Ketu: a reflective time, good for inner work over outward display.",
  "saturn-sun": "Sun with Saturn: authority and discipline meet; steady, honest work is the way through.",
  "mars-sun": "Sun with Mars: plenty of energy and courage; keep it pointed at good work.",
  "mars-venus": "Mars with Venus: warmth and passion run high; kindness keeps it sweet.",
  "jupiter-sun": "Sun with Jupiter: a blend that favours good counsel, faith and dignity.",
  "mercury-venus": "Mercury with Venus: graceful words, art and pleasant dealings.",
  "jupiter-saturn": "Jupiter with Saturn: wisdom meets patience, good for long term plans.",
};
/** A line for a pair of grahas meeting, or the general yuti line. */
export function pairText(a: TransitGrahaId, b: TransitGrahaId): string {
  return PAIR_TEXT[[a, b].sort().join("-")] ?? YUTI_TEXT;
}

/** A simple traditional practice per graha. The mantra is never translated. */
export const REMEDY: Record<TransitGrahaId, { mantra: string; practice: string }> = {
  sun: { mantra: "Om Suryaya Namah", practice: "You may offer water to the rising Sun and chant this mantra on Sundays. Respect for father and elders is also traditional." },
  mars: { mantra: "Om Angarakaya Namah", practice: "You may recite the Hanuman Chalisa on Tuesdays and share red lentils with those in need." },
  mercury: { mantra: "Om Budhaya Namah", practice: "You may chant this mantra on Wednesdays, feed green fodder to cows, and help a student with books." },
  jupiter: { mantra: "Om Gurave Namah", practice: "You may chant this mantra on Thursdays, honour your teachers, and offer yellow sweets or chana dal." },
  venus: { mantra: "Om Shukraya Namah", practice: "You may chant this mantra on Fridays, keep your surroundings clean and fragrant, and give white sweets or rice." },
  saturn: { mantra: "Om Shanaischaraya Namah", practice: "You may light a sesame oil lamp on Saturdays, help elders and workers, and give black sesame or mustard oil." },
  rahu: { mantra: "Om Rahave Namah", practice: "You may chant this mantra on Saturdays, worship Durga Maa, and feed birds or stray animals." },
  ketu: { mantra: "Om Ketave Namah", practice: "You may worship Lord Ganesha, chant this mantra on Tuesdays, and feed dogs or give a blanket to someone in need." },
};

export const REMEDY_NOTE = "These are traditional practices, offered as simple suggestions. Follow only what feels right for you.";

/** True when every text table is filled: a guard against a missing entry. */
export function MEANINGS_COMPLETE(): boolean {
  const grahas = Object.keys(GRAHA_NAME) as TransitGrahaId[];
  const filled = (s: string | undefined) => typeof s === "string" && s.trim().length > 10;
  return grahas.length === 8
    && grahas.every((g) => filled(INGRESS_TEXT[g]) && filled(REMEDY[g].practice) && filled(REMEDY[g].mantra) && GOCHARA_GOOD[g].length > 0)
    && (["mars", "mercury", "jupiter", "venus", "saturn"] as TransitGrahaId[]).every((g) => filled(RETRO_TEXT[g]) && filled(DIRECT_TEXT[g]))
    && SIGN_TEXT.length === 12 && SIGN_TEXT.every(filled)
    && HOUSE_TEXT.length === 12 && HOUSE_TEXT.every(filled)
    && RASHI_NAMES.length === 12 && RASHI_EN.length === 12;
}
