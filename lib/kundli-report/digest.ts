// ============================================================================
//  DIVASYA · Complete Kundli report — facts in words (pure)
//  Turns the stored facts into the plain-English fact sheet the writer reads,
//  using the report's own vocabulary, so that what it copies is already in
//  house style. Also the report's few explicit rules (best and toughest
//  times, which remedies, the gemstone rule), stated once and shared by the
//  prompt and the PDF so the narrative and the tables always agree.
// ============================================================================

import type { PeriodFact, ReportFacts } from "./facts";
import {
  DIGNITY_TEXT, GOOD_DIGNITY, HOUSE_TOPIC, KARAKA_TEXT, PLANETS, SIGNS, STARS, STAR_LORD, VARGA_NAME,
  dateLong, dms, joinAnd, mod12, monthYear, ordinal, pname,
} from "./format";

export const TZ = "Asia/Kolkata";
const d = (iso: string) => dateLong(iso, TZ);
const range = (p: { start: string; end: string }) => `${d(p.start)} to ${d(p.end)}`;
const houseOfSign = (f: ReportFacts, sign: number) => mod12(sign - f.asc.sign) + 1;
const fromMoon = (f: ReportFacts, sign: number) => mod12(sign - f.moon.sign) + 1;

export function signHouse(f: ReportFacts, sign: number): string {
  return `${SIGNS[sign]} (your ${ordinal(houseOfSign(f, sign))} house, ${ordinal(fromMoon(f, sign))} from the Moon)`;
}

function planetLine(f: ReportFacts, id: string): string {
  const p = f.planets[id];
  const bits = [
    `${pname(id)}: ${SIGNS[p.sign]} at ${dms(p.deg)}, ${ordinal(p.house)} house (${HOUSE_TOPIC[p.house - 1]})`,
    `birth star ${STARS[p.nakshatra]} quarter ${p.pada}`,
    `dignity: ${DIGNITY_TEXT[p.dignity] ?? p.dignity}`,
  ];
  if (p.retro && id !== "rahu" && id !== "ketu") bits.push("retrograde");
  if (p.combust) bits.push("combust (close to the Sun)");
  if (p.vargottama) bits.push("vargottama (same sign in the birth chart and the Navamsa)");
  if (p.rules.length) bits.push(`rules your ${joinAnd(p.rules.map(ordinal))} house${p.rules.length > 1 ? "s" : ""}`);
  bits.push(`looks at your ${joinAnd(p.aspects.map(ordinal))} house${p.aspects.length > 1 ? "s" : ""}`);
  bits.push(`Navamsa: ${SIGNS[p.d9.sign]} (${DIGNITY_TEXT[p.d9.dignity]})`);
  bits.push(`career chart (Dasamsa): ${SIGNS[p.d10.sign]} (${DIGNITY_TEXT[p.d10.dignity]})`);
  return `- ${bits.join("; ")}.`;
}

function houseLine(f: ReportFacts, h: ReportFacts["houses"][number]): string {
  const planets = h.planets.length ? joinAnd(h.planets.map(pname)) : "no planets";
  const asp = h.aspectedBy.length ? joinAnd(h.aspectedBy.map(pname)) : "no planet";
  return `- ${ordinal(h.house)} house (${HOUSE_TOPIC[h.house - 1]}): ${SIGNS[h.sign]}; lord ${pname(h.lord)} in the ${ordinal(h.lordHouse)} house; holds ${planets}; looked at by ${asp}; strength score ${h.sav} (average 28).`;
}

function yogaLine(y: ReportFacts["yogas"][number]): string {
  const why = y.factors.map((x) => x.replace(/\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\b/g, (w) => pname(w)).replace(/[—–]/g, ",")).join("; ");
  return `- ${y.name} (${y.benefic ? "supportive" : "asks for care"}): ${why}.`;
}

const CHECKED_YOGAS = [
  "Ruchaka Yoga", "Bhadra Yoga", "Hamsa Yoga", "Malavya Yoga", "Sasa Yoga", "Gaja Kesari Yoga", "Budha-Aditya Yoga",
  "Chandra-Mangala Yoga", "Sunapha Yoga", "Anapha Yoga", "Durudhura Yoga", "Kemadruma Yoga", "Kala Sarpa Yoga", "Raja Yoga",
];

function sadePhaseText(p: string | null): string {
  return p === "rising" ? "first phase (Saturn in the 12th from the Moon)" : p === "peak" ? "peak (Saturn on the Moon sign)" : p === "setting" ? "last phase (Saturn in the 2nd from the Moon)" : "not running";
}

/** The fact sheet every group sees. */
export function coreDigest(f: ReportFacts): string {
  const P = f.person;
  const ascLord = f.houses[0].lord;
  const lines: string[] = [];
  lines.push("BIRTH");
  lines.push(`- Name: ${P.name || "not given"}. Born ${P.dob}${P.tob ? ` at ${P.tob}` : " (birth time not known; noon assumed, so Ascendant and houses are approximate)"} in ${P.placeLabel}.`);
  lines.push(`- Report prepared on ${d(f.generatedAt)}. Positions: Swiss Ephemeris (${f.engine.precision}), sidereal zodiac, Lahiri ayanamsa ${dms(f.engine.ayanamsa)}, whole sign houses.`);
  lines.push("THREE PILLARS");
  lines.push(`- Ascendant: ${SIGNS[f.asc.sign]} at ${dms(f.asc.deg)}, in the birth star ${STARS[f.asc.nakshatra]} quarter ${f.asc.pada}. Ascendant lord: ${pname(ascLord)}, in the ${ordinal(f.planets[ascLord].house)} house.`);
  lines.push(`- Moon sign: ${SIGNS[f.moon.sign]} (Moon at ${dms(f.planets.moon.deg)}, ${ordinal(f.planets.moon.house)} house). Moon sign lord: ${pname(f.houses[houseOfSign(f, f.moon.sign) - 1].lord)}.`);
  lines.push(`- Birth star: ${STARS[f.moon.nakshatra]}, quarter ${f.moon.pada}; its lord is ${pname(STAR_LORD[f.moon.nakshatra % 9])}, which sets the order of the planet periods.`);
  lines.push("PLANETS");
  for (const id of PLANETS) lines.push(planetLine(f, id));
  lines.push("HOUSES (whole sign from the Ascendant)");
  for (const h of f.houses) lines.push(houseLine(f, h));
  lines.push(`- Ashtakavarga total ${f.savTotal} (always 337); house scores above 28 are strong, below 25 weak.`);
  lines.push("YOGAS FOUND BY THE ENGINE");
  if (f.yogas.length) f.yogas.forEach((y) => lines.push(yogaLine(y)));
  else lines.push("- None of the yogas the engine checks is formed.");
  lines.push(`- The engine checks only these: ${CHECKED_YOGAS.join(", ")}. Any of these not listed above is NOT present.`);
  lines.push("CHECKS");
  const mg = f.checks.mangal;
  lines.push(`- Mars check (Mangal dosha), houses 1, 2, 4, 7, 8, 12 counted from Ascendant, Moon and Venus: Mars is in house ${mg.houses.lagna ?? "unknown"} from the Ascendant, ${mg.houses.moon} from the Moon, ${mg.houses.venus} from Venus. Result: ${mg.manglik ? `present (${mg.strength} of 3 references)` : mg.cancelled ? `present but cancelled (Mars in its ${mg.cancellation === "exalted" ? "exaltation" : "own sign"})` : "not present"}.`);
  lines.push(`- Kaal Sarp: ${f.checks.kaalSarp ? "present" : "not present"}. Kemadruma: ${f.checks.kemadruma ? "present" : "not present"}.`);
  lines.push("SOUL PURPOSE (Chara Karakas, Jaimini)");
  lines.push(`- ${Object.entries(f.karakas).map(([r, p]) => `${KARAKA_TEXT[r] ?? r}: ${pname(p)}`).join("; ")}.`);
  lines.push(`- Arudha of the Ascendant (public image): ${signHouse(f, f.arudhaLagna)}. Arudha of the 7th: ${SIGNS[f.bhavaArudhas[6]]}. Arudha of the 10th: ${SIGNS[f.bhavaArudhas[9]]}.`);
  lines.push("NOW");
  const cv = f.current.vimshottari;
  lines.push(`- Planet period running on ${d(f.generatedAt)}: ${cv.map((p, i) => `${pname(p.lord)} ${["main period", "sub-period", "sub-sub-period"][i] ?? "period"} (${range(p)})`).join("; ") || "unknown"}.`);
  const cy = f.current.yogini;
  if (cy.length) lines.push(`- Yogini period: ${cy.map((p, i) => `${p.lord} ${i ? "sub-period" : "main period"} (${range(p)})`).join("; ")}.`);
  lines.push(`- Today Saturn is in ${signHouse(f, f.gochar.signs.saturn.sign)}; Sade Sati: ${sadePhaseText(f.gochar.sadeSati)}. Jupiter is in ${signHouse(f, f.gochar.signs.jupiter.sign)}. Rahu is in ${SIGNS[f.gochar.signs.rahu.sign]}, Ketu in ${SIGNS[f.gochar.signs.ketu.sign]}.`);
  return lines.join("\n");
}

function periodsDigest(f: ReportFacts): string {
  const lines = ["ALL MAIN PERIODS WITH SUB-PERIODS (Vimshottari)"];
  for (const m of f.vimshottari) {
    lines.push(`- ${pname(m.lord)} main period: ${range(m)}.`);
    if (m.children) lines.push(`  Sub-periods: ${m.children.map((c) => `${pname(c.lord)} ${d(c.start)} to ${d(c.end)}`).join("; ")}.`);
  }
  const cur = f.vimshottari.find((m) => m.children?.some((c) => c.children));
  if (cur) {
    lines.push(`SUB-SUB-PERIODS INSIDE THE ${pname(cur.lord).toUpperCase()} MAIN PERIOD`);
    for (const c of cur.children ?? []) if (c.children) lines.push(`- ${pname(c.lord)} sub-period: ${c.children.map((x) => `${pname(x.lord)} to ${d(x.end)}`).join("; ")}.`);
  }
  lines.push("YOGINI PERIODS (36-year cycle of eight; each Yogini is linked to a planet)");
  for (const m of f.yogini) {
    if (Date.parse(m.end) < Date.parse(f.generatedAt) - 15 * 365.25 * 86400000) continue;
    lines.push(`- ${m.lord} (${YOGINI_PLANET[m.lord] ?? ""}): ${range(m)}.`);
  }
  lines.push("BEST AND TOUGHEST TIMES (the report's rule, already applied)");
  for (const r of ratedPeriods(f)) lines.push(`- ${r.label}, ${range(r)}: ${r.rating}; ${r.reason}.`);
  return lines.join("\n");
}

export const YOGINI_PLANET: Record<string, string> = {
  Mangala: "Moon", Pingala: "Sun", Dhanya: "Jupiter", Bhramari: "Mars", Bhadrika: "Mercury", Ulka: "Saturn", Siddha: "Venus", Sankata: "Rahu",
};

function overlaps(a: { start: string; end: string }, b: { start: string; end: string }) {
  return Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
}

export interface Rated { label: string; start: string; end: string; rating: "supportive" | "demanding"; reason: string }

/**
 * The report's rule for best and toughest stretches: a period is supportive
 * when its ruling planet is exalted, in its own or root sign, or placed in
 * the 10th or 11th house; demanding when its ruler sits in the 8th house or
 * Saturn crosses the Moon sign (the peak of Sade Sati) during it. Where both
 * apply, it is demanding. Remaining sub-periods of the running main period,
 * then the next two main periods.
 */
export function ratedPeriods(f: ReportFacts): Rated[] {
  const now = Date.parse(f.generatedAt);
  const peaks = f.sadeSati.cycles.flatMap((c) => c.phases.filter((p) => p.phase === "peak"));
  const rate = (lord: string, span: { start: string; end: string }, label: string): Rated | null => {
    const p = f.planets[lord];
    if (!p) return null;
    const good: string[] = [];
    if (["exalted", "own", "moolatrikona"].includes(p.dignity)) good.push(`${pname(lord)} is ${DIGNITY_TEXT[p.dignity].toLowerCase()}`);
    if (p.house === 10 || p.house === 11) good.push(`${pname(lord)} sits in your ${ordinal(p.house)} house`);
    const bad: string[] = [];
    if (p.house === 8) bad.push(`${pname(lord)} sits in your 8th house`);
    if (peaks.some((pk) => overlaps(pk, span))) bad.push("Saturn crosses your Moon sign (peak of Sade Sati)");
    if (bad.length) return { label, ...span, rating: "demanding", reason: bad.join(" and ") };
    if (good.length) return { label, ...span, rating: "supportive", reason: good.join(" and ") };
    return null;
  };
  const out: Rated[] = [];
  const mi = f.vimshottari.findIndex((m) => Date.parse(m.start) <= now && now < Date.parse(m.end));
  if (mi >= 0) {
    const md = f.vimshottari[mi];
    for (const a of md.children ?? []) {
      if (Date.parse(a.end) <= now) continue;
      const r = rate(a.lord, a, `${pname(md.lord)} main period, ${pname(a.lord)} sub-period`);
      if (r) out.push(r);
    }
    for (const m of f.vimshottari.slice(mi + 1, mi + 3)) {
      const r = rate(m.lord, m, `${pname(m.lord)} main period`);
      if (r) out.push(r);
    }
  }
  return out;
}

function monthsDigest(f: ReportFacts): string {
  const lines = [`THE 12 MONTHS FROM ${monthYear(f.year.from, TZ).toUpperCase()} TO ${monthYear(new Date(Date.parse(f.year.to) - 86400000).toISOString(), TZ).toUpperCase()}`];
  lines.push("Slow planet signs on the 15th of each month (house from the Ascendant, house from the Moon):");
  for (const m of f.year.monthly) {
    const s = m.signs;
    const cell = (id: string) => `${pname(id)} ${SIGNS[s[id].sign]} (${ordinal(houseOfSign(f, s[id].sign))}, ${ordinal(fromMoon(f, s[id].sign))} from Moon)${s[id].retro && id !== "rahu" && id !== "ketu" ? " retrograde" : ""}`;
    lines.push(`- ${monthYear(m.month + "-15T06:00:00Z", TZ)}: ${["saturn", "jupiter", "rahu", "ketu", "mars"].map(cell).join("; ")}.`);
  }
  lines.push("Dated events in this window (India time):");
  for (const e of f.year.events) {
    if (e.kind === "ingress") lines.push(`- ${d(e.at)}: ${pname(e.planet)} enters ${signHouse(f, e.sign)}${e.retro ? " while retrograde" : ""}.`);
    else lines.push(`- ${d(e.at)}: ${pname(e.planet)} turns ${e.direction} in ${SIGNS[e.sign]} (your ${ordinal(houseOfSign(f, e.sign))} house).`);
  }
  const win = { start: f.year.from, end: f.year.to };
  const pd: string[] = [];
  const walk = (ps: PeriodFact[] | undefined, chain: string[]) => {
    for (const p of ps ?? []) {
      if (!overlaps(p, win)) continue;
      const c = [...chain, pname(p.lord)];
      if (p.children) walk(p.children, c);
      else pd.push(`- ${c.join(" / ")}: ${range(p)}.`);
    }
  };
  walk(f.vimshottari, []);
  lines.push("Planet periods in this window (main / sub / sub-sub):", ...pd);
  const yo: string[] = [];
  for (const m of f.yogini) for (const c of m.children ?? []) if (overlaps(c, win)) yo.push(`- ${m.lord} / ${c.lord}: ${range(c)}.`);
  lines.push("Yogini periods in this window (main / sub):", ...yo);
  return lines.join("\n");
}

function doshaDigest(f: ReportFacts): string {
  const lines = ["SADE SATI AND SATURN FROM THE MOON (month precision)"];
  for (const c of f.sadeSati.cycles) {
    if (Date.parse(c.end) < Date.parse(f.person.dob)) continue;
    lines.push(`- Sade Sati ${monthYear(c.start, TZ)} to ${monthYear(c.end, TZ)}: ${c.phases.map((p) => `${sadePhaseText(p.phase)} ${monthYear(p.start, TZ)} to ${monthYear(p.end, TZ)}`).join("; ")}.`);
  }
  for (const s of f.sadeSati.small) lines.push(`- Saturn ${ordinal(s.fromMoon)} from the Moon (${s.fromMoon === 4 ? "Kantaka" : "Ashtama"} Shani): ${monthYear(s.start, TZ)} to ${monthYear(s.end, TZ)}.`);
  lines.push(`- Today: Kantaka Shani ${f.gochar.kantaka ? "running" : "not running"}; Ashtama Shani ${f.gochar.ashtama ? "running" : "not running"}.`);
  lines.push(`- Rahu at ${dms(f.planets.rahu.deg)} ${SIGNS[f.planets.rahu.sign]}, Ketu at ${dms(f.planets.ketu.deg)} ${SIGNS[f.planets.ketu.sign]}.`);
  lines.push(`- Signs either side of the Moon sign: ${SIGNS[mod12(f.moon.sign - 1)]} holds ${joinAnd(f.houses[houseOfSign(f, mod12(f.moon.sign - 1)) - 1].planets.map(pname)) || "no planet"}; ${SIGNS[mod12(f.moon.sign + 1)]} holds ${joinAnd(f.houses[houseOfSign(f, mod12(f.moon.sign + 1)) - 1].planets.map(pname)) || "no planet"}.`);
  lines.push("KARAKAS IN THE NAVAMSA");
  for (const [r, p] of Object.entries(f.karakas)) lines.push(`- ${KARAKA_TEXT[r] ?? r} ${pname(p)}: Navamsa sign ${SIGNS[f.planets[p].d9.sign]}.`);
  return lines.join("\n");
}

function overviewDigest(f: ReportFacts): string {
  const lines = ["DIVISIONAL CHARTS (Ascendant sign of each, and the planets' signs)"];
  for (const [v, x] of Object.entries(f.vargas)) {
    if (v === "D1") continue;
    lines.push(`- ${VARGA_NAME[v]}: Ascendant ${SIGNS[x.asc]}; ${PLANETS.map((p) => `${pname(p)} ${SIGNS[x.planets[p]]}`).join(", ")}.`);
  }
  const pan = f.panchang;
  if (pan) {
    lines.push("PANCHANG OF THE BIRTH DAY");
    lines.push(`- Weekday ${pan.weekday}; lunar day (tithi) ${pan.tithi}, ${pan.paksha}; star of the day ${pan.nakshatra}; yoga of the day ${pan.yoga}; karana ${pan.karana}; lunar month ${pan.month}.`);
    if (pan.sunrise && pan.sunset) lines.push(`- Sunrise ${clockTz(pan.sunrise, f)}; sunset ${clockTz(pan.sunset, f)}.`);
  }
  lines.push("BEST AND TOUGHEST TIMES (the report's rule, already applied)");
  for (const r of ratedPeriods(f)) lines.push(`- ${r.label}, ${range(r)}: ${r.rating}; ${r.reason}.`);
  return lines.join("\n");
}

function clockTz(iso: string, f: ReportFacts): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: f.person.tz });
}

// ── remedies: the report's own rules ───────────────────────────────────────

export const MANTRA: Record<string, { mantra: string; meaning: string; day: string; give: string }> = {
  sun: { mantra: "Om Suryaya Namaha", meaning: "I bow to the Sun, the giver of light", day: "Sunday", give: "Wheat or jaggery; help for a father figure" },
  moon: { mantra: "Om Somaya Namaha", meaning: "I bow to the Moon, giver of calm", day: "Monday", give: "Rice, milk or white cloth; water to the thirsty" },
  mars: { mantra: "Om Mangalaya Namaha", meaning: "I bow to Mars, the auspicious one", day: "Tuesday", give: "Red lentils; time given to a brother or a friend in need" },
  mercury: { mantra: "Om Budhaya Namaha", meaning: "I bow to Mercury, the wise one", day: "Wednesday", give: "Green moong dal, or books and stationery to students" },
  jupiter: { mantra: "Om Gurave Namaha", meaning: "I bow to the teacher", day: "Thursday", give: "Chana dal or turmeric; time spent teaching" },
  venus: { mantra: "Om Shukraya Namaha", meaning: "I bow to Venus, the bright one", day: "Friday", give: "White sweets or curd; help for women in need" },
  saturn: { mantra: "Om Shanaischaraya Namaha", meaning: "I bow to Saturn, the slow-moving one", day: "Saturday", give: "Black sesame, mustard oil or warm clothes to workers and the elderly" },
  rahu: { mantra: "Om Rahave Namaha", meaning: "I bow to Rahu", day: "Saturday", give: "Blankets to the poor; help for people on the margins" },
  ketu: { mantra: "Om Ketave Namaha", meaning: "I bow to Ketu", day: "Tuesday", give: "Blankets or food for the poor; care for stray animals" },
};

export const GEMSTONE: Record<string, { stone: string; metal: string; finger: string }> = {
  sun: { stone: "ruby", metal: "gold", finger: "ring finger" },
  moon: { stone: "pearl", metal: "silver", finger: "little finger" },
  mars: { stone: "red coral", metal: "gold or copper", finger: "ring finger" },
  mercury: { stone: "emerald", metal: "gold", finger: "little finger" },
  jupiter: { stone: "yellow sapphire", metal: "gold", finger: "index finger" },
  venus: { stone: "diamond or white sapphire", metal: "silver or platinum", finger: "middle finger" },
  saturn: { stone: "blue sapphire", metal: "silver", finger: "middle finger" },
};

export interface RemedyPlan {
  planets: { id: string; why: string }[];
  fastingDay: string;
  ascLord: string;
  gem: { stone: string; metal: string; finger: string; day: string; caution: string | null };
}

/** Which planets the remedies address, and why (in order, at most five). */
export function remedyPlan(f: ReportFacts): RemedyPlan {
  const ascLord = f.houses[0].lord;
  const now = Date.parse(f.generatedAt);
  const soon = now + 3 * 365.25 * 86400000;
  const list: { id: string; why: string }[] = [];
  const add = (id: string, why: string) => { const e = list.find((x) => x.id === id); if (e) e.why += `; ${why}`; else list.push({ id, why }); };
  const al = f.planets[ascLord];
  add(ascLord, `Ascendant lord${al.dignity === "debilitated" || al.dignity === "enemy" ? `, in ${DIGNITY_TEXT[al.dignity].toLowerCase()}` : ""}`);
  const moon = f.planets.moon;
  const moonWhy: string[] = [];
  if (f.checks.kemadruma) moonWhy.push("Kemadruma Yoga");
  if ([6, 8, 12].includes(moon.house)) moonWhy.push(`Moon in the ${ordinal(moon.house)} house`);
  if (moon.dignity === "debilitated") moonWhy.push("Moon debilitated");
  if (moonWhy.length) add("moon", moonWhy.join("; "));
  const ss = f.sadeSati.cycles.find((c) => Date.parse(c.start) < soon && Date.parse(c.end) > now);
  if (ss) add("saturn", `Sade Sati ${Date.parse(ss.start) <= now ? "until" : "from"} ${monthYear(Date.parse(ss.start) <= now ? ss.end : ss.start, TZ)}`);
  else if (f.gochar.kantaka || f.gochar.ashtama) add("saturn", `Saturn ${f.gochar.ashtama ? "8th" : "4th"} from the Moon now`);
  const md = f.current.vimshottari[0];
  if (md) add(md.lord, `${pname(md.lord)} main period until ${d(md.end)}`);
  const strong = PLANETS.find((p) => p !== "rahu" && p !== "ketu" && ["exalted", "own", "moolatrikona"].includes(f.planets[p].dignity));
  if (strong) add(strong, "to draw on your strongest planet");
  const g = GEMSTONE[ascLord];
  const caution = GOOD_DIGNITY.has(al.dignity) ? null : `${pname(ascLord)} is in ${DIGNITY_TEXT[al.dignity].toLowerCase()} in your chart`;
  return { planets: list.slice(0, 5), fastingDay: MANTRA[ascLord].day, ascLord, gem: { ...g, day: MANTRA[ascLord].day, caution } };
}

function remediesDigest(f: ReportFacts): string {
  const r = remedyPlan(f);
  const lines = ["REMEDY PLAN (the report's rules; the PDF prints these tables)"];
  for (const p of r.planets) lines.push(`- ${pname(p.id)}: ${p.why}. Mantra ${MANTRA[p.id].mantra} ("${MANTRA[p.id].meaning}") on ${MANTRA[p.id].day}; charity: ${MANTRA[p.id].give}.`);
  lines.push(`- Fasting day: ${r.fastingDay} (weekday of the Ascendant lord, ${pname(r.ascLord)}).`);
  lines.push(`- Gemstone rule: only the Ascendant lord's stone is suggested: ${r.gem.stone}, in ${r.gem.metal}, on the ${r.gem.finger}, first worn on a ${r.gem.day} morning.${r.gem.caution ? ` Caution: ${r.gem.caution}.` : ""} Never stones for Rahu, Ketu or other planets without expert advice; consult an experienced astrologer in person first.`);
  return lines.join("\n");
}

/** The fact sheet for one LLM group: the core sheet plus what only that group needs. */
export function groupDigest(groupId: string, f: ReportFacts): string {
  const extra =
    groupId === "g_overview" ? overviewDigest(f) :
    groupId === "g_life" ? overviewDigest(f) :
    groupId === "g_periods" ? periodsDigest(f) :
    groupId === "g_months" ? monthsDigest(f) + "\n" + doshaDigest(f).split("\n").slice(0, 4).join("\n") :
    groupId === "g_doshas" ? doshaDigest(f) :
    groupId === "g_remedies" ? remediesDigest(f) + "\n" + doshaDigest(f).split("\n").slice(0, 3).join("\n") :
    "";
  return extra ? `${coreDigest(f)}\n${extra}` : coreDigest(f);
}
