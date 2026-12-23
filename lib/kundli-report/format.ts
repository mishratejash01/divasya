// ============================================================================
//  DIVASYA · Complete Kundli report — names and formatting (pure)
//  One vocabulary for the facts sheet, the prompts and the PDF, so the words
//  the writer sees are the words the reader sees: full planet names, English
//  sign names, "Ascendant", "Moon sign", "Birth star", "Planet period".
// ============================================================================

export const PLANETS = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"] as const;
export type PlanetId = (typeof PLANETS)[number];

export const PLANET_NAME: Record<string, string> = {
  sun: "Sun", moon: "Moon", mars: "Mars", mercury: "Mercury", jupiter: "Jupiter",
  venus: "Venus", saturn: "Saturn", rahu: "Rahu", ketu: "Ketu",
};

/** Planet colours for charts and planet names in the text (the only colour besides meaning). */
export const PLANET_HEX: Record<string, string> = {
  sun: "#b45309", moon: "#1d4ed8", mars: "#b91c1c", mercury: "#15803d", jupiter: "#a16207",
  venus: "#be185d", saturn: "#4338ca", rahu: "#6b21a8", ketu: "#7c2d12",
};
export const GOOD_HEX = "#17703a";
export const CARE_HEX = "#b42318";

export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];
export const SIGNS_SA = [
  "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
  "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena",
];
export const STARS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta",
  "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];
/** Lord of each birth star, in the Vimshottari order. */
export const STAR_LORD = ["ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury"];

export const DIGNITY_TEXT: Record<string, string> = {
  exalted: "Exalted", debilitated: "Debilitated", moolatrikona: "Root sign", own: "Own sign",
  great_friend: "Very friendly sign", friend: "Friendly sign", neutral: "Neutral sign",
  enemy: "Unfriendly sign", great_enemy: "Very unfriendly sign",
};
export const GOOD_DIGNITY = new Set(["exalted", "moolatrikona", "own", "great_friend", "friend"]);
export const CARE_DIGNITY = new Set(["debilitated", "enemy", "great_enemy"]);

export const HOUSE_TOPIC = [
  "self, body and temperament", "money, family and speech", "courage, siblings and skills",
  "home, mother and peace of mind", "children, study and romance", "health, work and obstacles",
  "partnership and marriage", "change, research and hidden matters", "fortune, teachers and faith",
  "career and public standing", "gains, income and friends", "expenses, rest and spiritual release",
];

/** Division names in plain words (the PDF and prompts never print "D9"). */
export const VARGA_NAME: Record<string, string> = {
  D1: "Birth chart", D2: "Hora (2nd division)", D3: "Drekkana (3rd division)", D4: "Chaturthamsa (4th division)",
  D7: "Saptamsa (7th division)", D9: "Navamsa (9th division)", D10: "Dasamsa (10th division)",
  D12: "Dwadasamsa (12th division)", D16: "Shodasamsa (16th division)", D20: "Vimsamsa (20th division)",
  D24: "Siddhamsa (24th division)", D27: "Bhamsa (27th division)", D30: "Trimsamsa (30th division)",
  D40: "Khavedamsa (40th division)", D45: "Akshavedamsa (45th division)", D60: "Shashtiamsa (60th division)",
};
export const VARGA_USE: Record<string, string> = {
  D1: "The whole of life.", D2: "Wealth and the way you hold resources.", D3: "Brothers and sisters, courage and initiative.",
  D4: "Home, property and fixed assets.", D7: "Children and creative legacy.", D9: "Marriage, inner strength and later life.",
  D10: "Career, status and public work.", D12: "Parents and inherited patterns.", D16: "Vehicles, comforts and everyday happiness.",
  D20: "Spiritual practice and devotion.", D24: "Learning, education and skill.", D27: "Physical and mental stamina.",
  D30: "Hidden weaknesses and how to guard against them.", D40: "Inheritance from the mother's line.",
  D45: "Character and values from the father's line.", D60: "Past-life patterns; the finest division, very time sensitive.",
};

export const KARAKA_TEXT: Record<string, string> = {
  AK: "Soul planet", AmK: "Career guide planet", BK: "Siblings planet", MK: "Mother planet",
  PK: "Children planet", GK: "Rivals planet", DK: "Spouse planet", PiK: "Father planet",
};

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const pname = (id: string) => PLANET_NAME[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
export const mod12 = (x: number) => ((x % 12) + 12) % 12;

export function ordinal(n: number): string {
  const t = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${t}`;
}

export function dms(deg: number): string {
  let d = Math.floor(deg);
  let m = Math.round((deg - d) * 60);
  if (m === 60) { d += 1; m = 0; }
  return `${d}°${String(m).padStart(2, "0")}′`;
}

/** "a, b and c" */
export function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function parts(iso: string, tz: string) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(new Date(iso))) o[p.type] = p.value;
  return { y: Number(o.year), m: Number(o.month), d: Number(o.day), hh: o.hour, mm: o.minute };
}

/** "23 July 2003" in the given zone. */
export function dateLong(iso: string, tz = "Asia/Kolkata"): string {
  const p = parts(iso, tz);
  return `${p.d} ${MONTHS[p.m - 1]} ${p.y}`;
}
/** "July 2003" */
export function monthYear(iso: string, tz = "Asia/Kolkata"): string {
  const p = parts(iso, tz);
  return `${MONTHS[p.m - 1]} ${p.y}`;
}
/** "09:53" */
export function clock(iso: string, tz = "Asia/Kolkata"): string {
  const p = parts(iso, tz);
  return `${p.hh}:${p.mm}`;
}
/** "Wednesday 23 July 2003" from "2003-07-23", no zone shift. */
export function birthDateLong(dob: string): string {
  const [y, m, d] = dob.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  return `${wd} ${d} ${MONTHS[m - 1]} ${y}`;
}
