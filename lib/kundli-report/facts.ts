// ============================================================================
//  DIVASYA · Complete Kundli report — the facts (server only)
//  Everything the report says about positions, strengths, combinations,
//  periods and dates comes from here, computed once by the app's own engine
//  and stored with the report. The writer only interprets these facts; the
//  PDF prints its tables straight from them. Plain JSON (dates as ISO text)
//  so it can live in a jsonb column and be re-rendered at any time.
// ============================================================================

import type { BirthInput } from "../reports/input";
import type { Kundli } from "../kundli/index";
import type { DashaPeriod } from "../dasha";
import { currentDasha } from "../dasha";
import { VARGA_LIST, vargaSign, type VargaId } from "../kundli/varga";
import { ASPECTS, dignityOf, signLord } from "../kundli/dignity";
import { mangalDosha, type MangalResult } from "../matching/mangal";
import { computeGochar } from "../gochar/index";
import { findTransits } from "../transits/index";
import { computePositions } from "../astro/engine";
import { birthToUTC } from "../astro/time";
import { computePanchang, karanaIndexFromSlot } from "../panchang/index";
import { getCatalog } from "../panchang/catalog";
import type { GrahaId } from "../astro/types";
import { PLANETS, mod12 } from "./format";

export interface PeriodFact { lord: string; start: string; end: string; children?: PeriodFact[] }
export interface SpanFact { sign: number; start: string; end: string }

export interface PlanetFact {
  sign: number; deg: number; lon: number; house: number; nakshatra: number; pada: number;
  retro: boolean; combust: boolean; dignity: string; vargottama: boolean;
  d9: { sign: number; dignity: string }; d10: { sign: number; dignity: string };
  /** houses this planet rules */
  rules: number[];
  /** houses it looks at (whole sign) */
  aspects: number[];
}

export interface HouseFact { house: number; sign: number; lord: string; lordHouse: number; planets: string[]; aspectedBy: string[]; sav: number }

export type SadePhase = "rising" | "peak" | "setting";
export interface SadeSatiCycle { start: string; end: string; phases: { sign: number; phase: SadePhase; start: string; end: string }[] }
export interface SmallSaturn { fromMoon: 4 | 8; start: string; end: string }

export interface YearEvent { at: string; kind: "ingress" | "station"; planet: string; sign: number; fromSign?: number; direction?: "retrograde" | "direct"; retro?: boolean }

export interface ReportFacts {
  v: 1;
  generatedAt: string;
  person: { name: string; dob: string; tob: string | null; place: string; placeLabel: string; lat: number; lon: number; tz: string };
  engine: { precision: string; ayanamsa: number; approximate: boolean };
  asc: { lon: number; sign: number; deg: number; nakshatra: number; pada: number };
  moon: { sign: number; nakshatra: number; pada: number };
  planets: Record<string, PlanetFact>;
  vargas: Record<string, { asc: number; planets: Record<string, number> }>;
  houses: HouseFact[];
  sav: number[];
  savTotal: number;
  karakas: Record<string, string>;
  arudhaLagna: number;
  bhavaArudhas: number[];
  yogas: { id: string; name: string; factors: string[]; benefic: boolean }[];
  checks: { kaalSarp: boolean; kemadruma: boolean; mangal: MangalResult };
  vimshottari: PeriodFact[];
  yogini: PeriodFact[];
  current: { vimshottari: PeriodFact[]; yogini: PeriodFact[] };
  gochar: { date: string; signs: Record<string, { sign: number; retro: boolean }>; saturnFromMoon: number; jupiterFromMoon: number; sadeSati: SadePhase | null; kantaka: boolean; ashtama: boolean };
  sadeSati: { cycles: SadeSatiCycle[]; small: SmallSaturn[] };
  year: { from: string; to: string; events: YearEvent[]; monthly: { month: string; signs: Record<string, { sign: number; retro: boolean }> }[] };
  panchang: {
    weekday: string; sunrise: string | null; sunset: string | null; moonrise: string | null; moonset: string | null;
    tithi: string; tithiNumber: number; paksha: string; nakshatra: string; yoga: string; karana: string; month: string;
    kaals: { code: string; start: string; end: string }[];
  } | null;
}

const YEAR_MS = 365.25 * 86400000;
const DAY = 86400000;

const iso = (d: Date) => d.toISOString();

function period(p: DashaPeriod, depth: number): PeriodFact {
  const out: PeriodFact = { lord: p.lord, start: iso(p.start), end: iso(p.end) };
  if (depth > 1 && p.children?.length) out.children = p.children.map((c) => period(c, depth - 1));
  return out;
}

/** Main and sub periods for all of life; sub-sub-periods only for the running main period and the next. */
export function vimshottariFacts(vim: DashaPeriod[], now: Date): PeriodFact[] {
  const cur = vim.findIndex((m) => now >= m.start && now < m.end);
  return vim.map((m, i) => period(m, i === cur || i === cur + 1 ? 3 : 2));
}

/** The 36-year Yogini wheel repeats exactly; extend it until it covers `until`. */
export function yoginiFacts(yog: DashaPeriod[], until: Date): PeriodFact[] {
  const base = yog.map((m) => period(m, 2));
  if (!base.length) return base;
  const out = [...base];
  const shift = (p: PeriodFact, ms: number): PeriodFact => ({
    lord: p.lord,
    start: new Date(Date.parse(p.start) + ms).toISOString(),
    end: new Date(Date.parse(p.end) + ms).toISOString(),
    ...(p.children ? { children: p.children.map((c) => shift(c, ms)) } : {}),
  });
  let k = 1;
  while (Date.parse(out[out.length - 1].end) < until.getTime() && k < 6) {
    for (const m of base) out.push(shift(m, 36 * YEAR_MS * k));
    k++;
  }
  return out;
}

/** Group Saturn's sign spans into Sade Sati cycles (12th, 1st, 2nd from the Moon) and the 4th / 8th transits. */
export function sadeSatiFromSpans(spans: SpanFact[], moonSign: number): { cycles: SadeSatiCycle[]; small: SmallSaturn[] } {
  const phaseOf = (sign: number): SadePhase | null => {
    const h = mod12(sign - moonSign) + 1;
    return h === 12 ? "rising" : h === 1 ? "peak" : h === 2 ? "setting" : null;
  };
  const raw: SadeSatiCycle[] = [];
  let cur: SadeSatiCycle | null = null;
  for (const s of spans) {
    const ph = phaseOf(s.sign);
    if (ph) {
      if (!cur) cur = { start: s.start, end: s.end, phases: [] };
      cur.phases.push({ sign: s.sign, phase: ph, start: s.start, end: s.end });
      cur.end = s.end;
    } else if (cur) { raw.push(cur); cur = null; }
  }
  if (cur) raw.push(cur);
  // Saturn stepping back out for a few months does not end a Sade Sati
  const cycles: SadeSatiCycle[] = [];
  for (const c of raw) {
    const last = cycles[cycles.length - 1];
    if (last && Date.parse(c.start) - Date.parse(last.end) < 400 * DAY) { last.phases.push(...c.phases); last.end = c.end; }
    else cycles.push({ ...c, phases: [...c.phases] });
  }
  const small: SmallSaturn[] = [];
  for (const s of spans) {
    const h = mod12(s.sign - moonSign) + 1;
    if (h !== 4 && h !== 8) continue;
    const last = small[small.length - 1];
    if (last && last.fromMoon === h && Date.parse(s.start) - Date.parse(last.end) < 400 * DAY) last.end = s.end;
    else small.push({ fromMoon: h, start: s.start, end: s.end });
  }
  return { cycles, small };
}

/** Kaal Sarp as the engine detects it (all seven visible planets on one side of the node axis). */
export function hasKaalSarp(lon: Record<string, number>): boolean {
  const rahu = lon.rahu, ketu = lon.ketu;
  const span = (ketu - rahu + 360) % 360;
  const side = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"].map((p) => {
    const a = (lon[p] - rahu + 360) % 360;
    return a > 0 && a < span;
  });
  return side.every(Boolean) || side.every((x) => !x);
}

/** The 12 months the forecast covers: from the 1st of this month (or next, after the 15th). */
export function yearWindow(now: Date, tz = "Asia/Kolkata"): { from: Date; to: Date } {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(now)) if (p.type !== "literal") o[p.type] = Number(p.value);
  let y = o.year, m = o.month - 1;
  if (o.day > 15) { m += 1; if (m > 11) { m = 0; y += 1; } }
  // midnight India time is 18:30 UTC of the day before; transit dates are shown in India time
  const from = new Date(Date.UTC(y, m, 1) - 5.5 * 3600000);
  const to = new Date(Date.UTC(y + 1, m, 1) - 5.5 * 3600000);
  return { from, to };
}

async function saturnSpans(from: Date, to: Date): Promise<SpanFact[]> {
  const STEP = 5 * DAY;
  const spans: SpanFact[] = [];
  let cur = -1, curStart = from.getTime();
  for (let t = from.getTime(); t <= to.getTime(); t += STEP) {
    const s = (await computePositions(new Date(t))).positions.saturn.signIndex;
    if (s !== cur) {
      if (cur >= 0) spans.push({ sign: cur, start: new Date(curStart).toISOString(), end: new Date(t).toISOString() });
      cur = s; curStart = t;
    }
  }
  spans.push({ sign: cur, start: new Date(curStart).toISOString(), end: to.toISOString() });
  return spans;
}

async function panchangFacts(birthUTC: Date, k: Kundli): Promise<ReportFacts["panchang"]> {
  try {
    const pan = await computePanchang(birthUTC, k.meta.lat, k.meta.lon, k.meta.tz);
    const cat = await getCatalog();
    const t = cat.tithi[pan.tithi.current - 1];
    return {
      weekday: cat.vaara[pan.weekday]?.name_en ?? "",
      sunrise: pan.sunrise ? iso(pan.sunrise) : null, sunset: pan.sunset ? iso(pan.sunset) : null,
      moonrise: pan.moonrise ? iso(pan.moonrise) : null, moonset: pan.moonset ? iso(pan.moonset) : null,
      tithi: t?.name ?? "", tithiNumber: pan.tithi.current,
      paksha: t?.paksha === "krishna" ? "Waning half (Krishna paksha)" : "Waxing half (Shukla paksha)",
      nakshatra: cat.nakshatra[pan.nakshatra.current]?.name ?? "",
      yoga: cat.yoga[pan.yoga.current]?.name ?? "",
      karana: cat.karana[karanaIndexFromSlot(pan.karana.current)]?.name ?? "",
      month: cat.masa[pan.masa.amantaId]?.amanta ?? "",
      kaals: pan.kaals.map((w) => ({ code: w.code, start: iso(w.start), end: iso(w.end) })),
    };
  } catch {
    return null;
  }
}

/** Every calculated fact for one person. Deterministic for a given `now`. */
export async function computeReportFacts(input: BirthInput, placeLabel: string, k: Kundli, now: Date = new Date()): Promise<ReportFacts> {
  const c = k.chart;
  const g = c.grahas;
  const lagna = c.lagnaSign;
  const birthUTC = birthToUTC(k.meta.dob, k.meta.tob, k.meta.tz);

  const planets: Record<string, PlanetFact> = {};
  for (const id of PLANETS) {
    const s = g[id as GrahaId];
    planets[id] = {
      sign: s.sign, deg: s.degInSign, lon: s.lon, house: s.house, nakshatra: s.nakshatra, pada: s.pada,
      retro: s.retrograde, combust: s.combust, dignity: s.dignity, vargottama: s.vargottama,
      // no degree inside a division, so the root sign rule is not applied there
      d9: { sign: s.vargas.D9, dignity: dignityOf(id as GrahaId, s.vargas.D9, -1) },
      d10: { sign: s.vargas.D10, dignity: dignityOf(id as GrahaId, s.vargas.D10, -1) },
      rules: id === "rahu" || id === "ketu" ? [] : Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => signLord(mod12(lagna + h - 1)) === id),
      aspects: ASPECTS[id as GrahaId].map((o) => mod12(s.house - 1 + o - 1) + 1),
    };
  }

  const vargas: ReportFacts["vargas"] = {};
  for (const v of VARGA_LIST) {
    const ps: Record<string, number> = {};
    for (const id of PLANETS) ps[id] = g[id as GrahaId].vargas[v as VargaId];
    vargas[v] = { asc: vargaSign(v, c.ascendant), planets: ps };
  }

  const houses: HouseFact[] = c.bhavas.map((b) => ({
    house: b.house, sign: b.sign, lord: b.lord, lordHouse: g[b.lord].house,
    planets: [...b.planets], aspectedBy: PLANETS.filter((p) => planets[p].aspects.includes(b.house)),
    sav: k.ashtakavarga.sav[b.sign],
  }));

  const ascNak = Math.floor(c.ascendant / (360 / 27));
  const ascPada = Math.floor((c.ascendant - ascNak * (360 / 27)) / (360 / 108)) + 1;

  const lon: Record<string, number> = {};
  for (const id of PLANETS) lon[id] = g[id as GrahaId].lon;

  const mangal = mangalDosha({ mars: g.mars.sign, lagna: k.meta.tob ? lagna : null, moon: g.moon.sign, venus: g.venus.sign });

  const until = new Date(now.getTime() + 40 * YEAR_MS);
  const vimCur = currentDasha(k.dashas.vimshottari, now);
  const yogCur = currentDasha(k.dashas.yogini, now);

  const { from, to } = yearWindow(now);
  const satTo = new Date(Math.min(until.getTime(), birthUTC.getTime() + 100 * YEAR_MS));

  const [gochar, spans, tw, panchang] = await Promise.all([
    computeGochar(k.moonSign, now),
    saturnSpans(birthUTC, satTo),
    findTransits(from, to),
    panchangFacts(birthUTC, k),
  ]);

  const monthly: ReportFacts["year"]["monthly"] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(from.getTime() + 15 * DAY);
    d.setUTCMonth(d.getUTCMonth() + i);
    const pos = (await computePositions(d)).positions;
    const signs: Record<string, { sign: number; retro: boolean }> = {};
    for (const id of ["sun", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]) signs[id] = { sign: pos[id as GrahaId].signIndex, retro: pos[id as GrahaId].retrograde };
    monthly.push({ month: d.toISOString().slice(0, 7), signs });
  }

  const events: YearEvent[] = [];
  for (const e of tw.events) {
    if (e.kind === "ingress" && ["jupiter", "saturn", "rahu", "ketu", "mars", "sun"].includes(e.graha))
      events.push({ at: e.at, kind: "ingress", planet: e.graha, sign: e.toSign, fromSign: e.fromSign, retro: e.retrograde });
    else if (e.kind === "station" && ["jupiter", "saturn", "mars", "mercury", "venus"].includes(e.graha))
      events.push({ at: e.at, kind: "station", planet: e.graha, sign: e.sign, direction: e.direction });
  }

  const gsigns: Record<string, { sign: number; retro: boolean }> = {};
  for (const id of PLANETS) gsigns[id] = { sign: gochar.transits[id as GrahaId].sign, retro: gochar.transits[id as GrahaId].retrograde };

  return {
    v: 1,
    generatedAt: now.toISOString(),
    person: { name: input.name, dob: input.dob, tob: input.tob, place: input.place, placeLabel, lat: k.meta.lat, lon: k.meta.lon, tz: k.meta.tz },
    engine: { precision: k.meta.precision, ayanamsa: k.meta.ayanamsa, approximate: k.meta.approximate },
    asc: { lon: c.ascendant, sign: lagna, deg: c.ascendant % 30, nakshatra: ascNak, pada: ascPada },
    moon: { sign: k.moonSign, nakshatra: k.moonNakshatra, pada: k.moonPada },
    planets, vargas, houses,
    sav: [...k.ashtakavarga.sav], savTotal: k.ashtakavarga.savTotal,
    karakas: { ...c.charaKarakas } as Record<string, string>,
    arudhaLagna: c.arudhaLagna, bhavaArudhas: [...c.bhavaArudhas],
    yogas: k.yogas.map((y) => ({ id: y.id, name: y.name, factors: y.factors, benefic: y.benefic })),
    checks: { kaalSarp: hasKaalSarp(lon), kemadruma: k.yogas.some((y) => y.id === "kemadruma"), mangal },
    vimshottari: vimshottariFacts(k.dashas.vimshottari, now),
    yogini: yoginiFacts(k.dashas.yogini, until),
    current: {
      vimshottari: vimCur.map((p) => ({ lord: p.lord, start: iso(p.start), end: iso(p.end) })),
      yogini: yogCur.map((p) => ({ lord: p.lord, start: iso(p.start), end: iso(p.end) })),
    },
    gochar: {
      date: gochar.date, signs: gsigns, saturnFromMoon: gochar.saturnHouse, jupiterFromMoon: gochar.jupiterHouse,
      sadeSati: gochar.sadeSati.phase, kantaka: gochar.kantakaShani, ashtama: gochar.ashtamaShani,
    },
    sadeSati: sadeSatiFromSpans(spans, k.moonSign),
    year: { from: from.toISOString(), to: to.toISOString(), events, monthly },
    panchang,
  };
}
