// ============================================================================
//  DIVASYA · Reports — the Janma Kundli PDF (A4, three pages)
//  Page 1: who, when, where, the summary and both charts. Then the grahas,
//  yogas, Vimshottari timeline and Sarvashtakavarga. Everything comes from
//  one computeKundli result, the same one the Kundli screen shows.
// ============================================================================

import type { Kundli } from "../kundli/index";
import { vargaSign } from "../kundli/varga";
import { NAKSHATRAS, RASHIS_SA } from "../astro/constants";
import { birthToUTC } from "../astro/time";
import type { BirthInput } from "./input";
import { drawNorthChart, type ChartPlacement } from "./chart";
import { COLOR, ReportDoc, birthDate, coverBand, ephemerisCredit, longDate, type Cell } from "./pdf-kit";

const GRAHA_ORDER = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"] as const;
const NAME: Record<string, string> = {
  sun: "Sun", moon: "Moon", mars: "Mars", mercury: "Mercury", jupiter: "Jupiter",
  venus: "Venus", saturn: "Saturn", rahu: "Rahu", ketu: "Ketu",
};
const ABBR: Record<string, string> = {
  sun: "Su", moon: "Mo", mars: "Ma", mercury: "Me", jupiter: "Ju", venus: "Ve", saturn: "Sa", rahu: "Ra", ketu: "Ke",
};
const DIGNITY: Record<string, string> = {
  exalted: "Exalted", debilitated: "Debilitated", moolatrikona: "Moolatrikona", own: "Own sign",
  great_friend: "Great friend", friend: "Friendly", neutral: "Neutral", enemy: "Enemy sign", great_enemy: "Great enemy",
};
const YEAR_MS = 365.25 * 86400000;
const GRAHA_WORD = /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\b/g;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dms = (deg: number) => {
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return `${d}°${String(m).padStart(2, "0")}′`;
};

export interface KundliReportInput {
  person: BirthInput;
  placeLabel: string;
  kundli: Kundli;
  generatedAt?: Date;
}

export async function buildKundliReport({ person, placeLabel, kundli: k, generatedAt = new Date() }: KundliReportInput): Promise<Uint8Array> {
  const tz = k.meta.tz;
  const generated = `Generated on ${longDate(generatedAt)}`;
  const d = await ReportDoc.create({
    title: person.name ? `Janma Kundli of ${person.name}` : "Janma Kundli",
    subject: "Vedic birth chart report",
    runningTitle: person.name ? `Janma Kundli · ${person.name}` : "Janma Kundli",
  });
  const g = k.chart.grahas;

  // ── page 1: identity, summary, charts ───────────────────────────────────
  d.addPage();
  coverBand(d, "Janma Kundli report", generated);

  // A name the font cannot draw (Devanagari, Tamil…) falls back to the title.
  const shownName = d.drawableName(person.name, "Janma Kundli");
  d.runningTitle = shownName === "Janma Kundli" ? shownName : `Janma Kundli · ${shownName}`;
  d.para(shownName, { size: 24, bold: true, leading: 30, after: 2 });
  const born = person.tob ? `Born on ${birthDate(person.dob)} at ${person.tob}` : `Born on ${birthDate(person.dob)}`;
  d.para(born, { size: 10.5, color: COLOR.inkDim, after: 0 });
  const lat = `${Math.abs(k.meta.lat).toFixed(2)}° ${k.meta.lat >= 0 ? "N" : "S"}`;
  const lon = `${Math.abs(k.meta.lon).toFixed(2)}° ${k.meta.lon >= 0 ? "E" : "W"}`;
  d.para(`${placeLabel}  ·  ${lat}, ${lon}  ·  ${tz}`, { size: 8.8, color: COLOR.muted, after: 12 });

  const chain = k.dashas.currentVimshottari;
  const maha = chain[0], antar = chain[1];
  const short = (dt: Date) => dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: tz });
  const cards: [string, string, string][] = [
    ["Lagna", RASHIS_SA[k.chart.lagnaSign], `${dms(k.chart.ascendant % 30)} in the sign`],
    ["Moon sign (Rashi)", RASHIS_SA[k.moonSign], `Moon at ${dms(g.moon.degInSign)}`],
    ["Nakshatra", NAKSHATRAS[k.moonNakshatra], `Pada ${k.moonPada}`],
    ["Current dasha", maha ? (antar ? `${cap(maha.lord)} · ${cap(antar.lord)}` : cap(maha.lord)) : "Not available",
      antar ? `Antardasha until ${short(antar.end)}` : maha ? `Until ${short(maha.end)}` : ""],
  ];
  const gap = 8, cw = (d.width - gap * 3) / 4, ch = 54;
  cards.forEach(([a, b, c], i) => d.card(d.left + i * (cw + gap), d.y, cw, ch, a, b, c));
  d.y += ch + 10;
  if (!person.tob) {
    d.para("Birth time not known: noon is assumed, so the Lagna, the houses and the Navamsa are approximate.", { size: 8.6, color: COLOR.avoid, after: 2 });
  }

  d.heading("Birth charts", { keepWith: 260 });
  const size = 228, cgap = d.width - size * 2;
  const d1: ChartPlacement[] = GRAHA_ORDER.map((id) => ({ abbr: ABBR[id], sign: g[id].sign, retro: g[id].retrograde, combust: g[id].combust }));
  const d9: ChartPlacement[] = GRAHA_ORDER.map((id) => ({ abbr: ABBR[id], sign: g[id].vargas.D9, retro: g[id].retrograde, combust: g[id].combust }));
  d.text("Rasi chart (D1)", d.left + size / 2, d.y + 4, { size: 9.5, bold: true, align: "center" });
  d.text("Navamsa chart (D9)", d.left + size + cgap + size / 2, d.y + 4, { size: 9.5, bold: true, align: "center" });
  d.y += 8;
  drawNorthChart(d, d.left, d.y, size, k.chart.lagnaSign, d1);
  drawNorthChart(d, d.left + size + cgap, d.y, size, vargaSign("D9", k.chart.ascendant), d9);
  d.y += size + 4;
  d.para("Numbers are the rashis, 1 Mesha to 12 Meena. La marks the Lagna (house 1, top centre); houses run anticlockwise. A small R is a retrograde graha; grey is combust.",
    { size: 7.8, color: COLOR.muted, after: 8 });

  // key facts in two columns, filling the rest of page one
  const facts: [string, string][] = [
    ["Lagna degree", `${dms(k.chart.ascendant % 30)} ${RASHIS_SA[k.chart.lagnaSign]}`],
    ["Lagna lord", NAME[k.chart.bhavas[0].lord] ?? cap(k.chart.bhavas[0].lord)],
    ["Arudha Lagna", RASHIS_SA[k.chart.arudhaLagna]],
    ["Atmakaraka", k.chart.charaKarakas.AK ? NAME[k.chart.charaKarakas.AK] : "–"],
    ["Darakaraka (spouse)", k.chart.charaKarakas.DK ? NAME[k.chart.charaKarakas.DK] : "–"],
    ["Ayanamsa (Lahiri)", `${k.meta.ayanamsa.toFixed(4)}°`],
  ];
  d.ensure(3 * 20 + 10);
  const half = d.width / 2;
  facts.forEach(([a, b], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = d.left + col * (half + 6), y = d.y + row * 20;
    d.line(x, y, x + half - 6, y, COLOR.line, 0.5);
    d.text(a, x, y + 13.5, { size: 8.8, color: COLOR.muted });
    d.text(b, x + half - 6, y + 13.5, { size: 9, bold: true, align: "right" });
  });
  d.y += 3 * 20 + 6;

  // ── grahas and yogas ────────────────────────────────────────────────────
  d.addPage();
  d.heading("Grahas", { sub: "Sidereal positions (Lahiri). Houses are whole-sign from the Lagna." });
  d.table(
    [
      { label: "Graha", w: 62 }, { label: "Sign", w: 70 }, { label: "Degree", w: 48, align: "right" },
      { label: "House", w: 38, align: "right" }, { label: "Nakshatra", w: 96 }, { label: "Pada", w: 32, align: "right" },
      { label: "Dignity", w: 74 }, { label: "State", w: 76 },
    ],
    GRAHA_ORDER.map((id): Cell[] => {
      const s = g[id];
      const state = [s.retrograde && "Retrograde", s.combust && "Combust", s.vargottama && "Vargottama"].filter(Boolean).join(", ");
      return [
        { text: NAME[id], bold: true }, RASHIS_SA[s.sign], dms(s.degInSign), String(s.house),
        NAKSHATRAS[s.nakshatra], String(s.pada),
        { text: DIGNITY[s.dignity] ?? cap(s.dignity), color: s.dignity === "exalted" || s.dignity === "own" || s.dignity === "moolatrikona" ? COLOR.good : s.dignity === "debilitated" ? COLOR.avoid : COLOR.ink },
        { text: state || "–", color: state ? (s.retrograde ? COLOR.avoid : COLOR.ink) : COLOR.muted },
      ];
    }),
  );

  d.heading("Yogas in the chart", { keepWith: 40 });
  if (k.yogas.length) {
    d.table(
      [{ label: "Yoga", w: 150 }, { label: "Formed by", w: 349 }],
      k.yogas.map((y): Cell[] => [{ text: y.name, bold: true }, cap(y.factors.join("; ").replace(GRAHA_WORD, (w) => NAME[w]))]),
    );
  } else {
    d.para("None of the classical yogas we check for is formed in this chart. That is common and says nothing bad on its own.", { size: 9.2, color: COLOR.inkDim });
  }

  // ── Ashtakavarga ────────────────────────────────────────────────────────
  d.heading("Sarvashtakavarga", { keepWith: 190, sub: `Benefic points (bindus) each sign receives from the seven grahas and the Lagna. Total ${k.ashtakavarga.savTotal}; 28 is the average. Signs at 28 or more support the house they hold.` });
  savChart(d, k.ashtakavarga.sav, k.chart.lagnaSign);


  // ── Vimshottari ─────────────────────────────────────────────────────────
  // The first Mahadasha began before birth; only the part from birth is lived.
  const birthMs = birthToUTC(k.meta.dob, k.meta.tob, tz).getTime();
  const mds = k.dashas.vimshottari.slice(0, 9);
  const now = generatedAt.getTime();
  d.heading("Vimshottari Mahadasha", { keepWith: 300, sub: "The 120-year cycle of planetary periods, started from the Moon's nakshatra at birth." });
  dashaBar(d, mds.map((m) => ({ lord: m.lord, start: Math.max(m.start.getTime(), birthMs), end: m.end.getTime() })), now);
  d.table(
    [{ label: "Mahadasha", w: 120 }, { label: "Begins", w: 130 }, { label: "Ends", w: 130 }, { label: "Years", w: 60, align: "right" }, { label: "", w: 59, align: "right" }],
    mds.map((m): Cell[] => {
      const from = Math.max(m.start.getTime(), birthMs);
      const active = m.start.getTime() <= now && now < m.end.getTime();
      return [
        { text: NAME[m.lord] ?? cap(m.lord), bold: active },
        m.start.getTime() < birthMs ? `${short(new Date(from))} (birth)` : short(m.start),
        short(m.end),
        ((m.end.getTime() - from) / YEAR_MS).toFixed(1),
        active ? { text: "Running", bold: true, color: COLOR.bhagwa } : "",
      ];
    }),
    { highlight: (i) => mds[i].start.getTime() <= now && now < mds[i].end.getTime() },
  );

  if (maha?.children?.length) {
    d.heading(`Antardashas within ${NAME[maha.lord] ?? cap(maha.lord)} Mahadasha`, { keepWith: 200 });
    const ads = maha.children;
    d.table(
      [{ label: "Antardasha", w: 160 }, { label: "Begins", w: 140 }, { label: "Ends", w: 140 }, { label: "", w: 59, align: "right" }],
      ads.map((a): Cell[] => {
        const active = a.start.getTime() <= now && now < a.end.getTime();
        return [
          { text: `${NAME[maha.lord] ?? cap(maha.lord)} · ${NAME[a.lord] ?? cap(a.lord)}`, bold: active },
          short(new Date(Math.max(a.start.getTime(), birthMs))), short(a.end),
          active ? { text: "Running", bold: true, color: COLOR.bhagwa } : "",
        ];
      }),
      { highlight: (i) => ads[i].start.getTime() <= now && now < ads[i].end.getTime() },
    );
  }

  return d.finish(ephemerisCredit(k.meta.precision), `${generated} · Lahiri ayanamsa ${k.meta.ayanamsa.toFixed(4)}°`);
}

/** One bar, each Mahadasha a segment in proportion to its length; the running one in bhagwa. */
function dashaBar(d: ReportDoc, segs: { lord: string; start: number; end: number }[], now: number): void {
  if (!segs.length) return;
  d.ensure(58);
  d.y += 10; // room for the "Today" marker above the bar
  const t0 = segs[0].start, t1 = segs[segs.length - 1].end;
  const W = d.width, H = 16, y = d.y;
  const X = (t: number) => d.left + ((t - t0) / (t1 - t0)) * W;
  segs.forEach((s, i) => {
    const active = s.start <= now && now < s.end;
    const x0 = X(s.start), x1 = X(s.end);
    d.rect(x0, y, Math.max(0.5, x1 - x0 - 1), H, { fill: active ? COLOR.bhagwa : i % 2 ? COLOR.tintDeep : COLOR.tint });
    if (x1 - x0 > 16) d.text(ABBR[s.lord] ?? cap(s.lord).slice(0, 2), (x0 + x1) / 2, y + 11, { size: 7.6, bold: true, color: active ? COLOR.white : COLOR.inkDim, align: "center" });
    if (i === 0 || x0 - X(segs[i - 1].start) > 24)
      d.text(new Date(s.start).getUTCFullYear().toString(), x0, y + H + 10, { size: 6.8, color: COLOR.muted });
  });
  if (now > t0 && now < t1) {
    const xn = X(now);
    d.line(xn, y - 4, xn, y + H + 2, COLOR.ink, 1);
    d.text("Today", xn, y - 6, { size: 6.8, color: COLOR.ink, align: "center" });
  }
  d.y += H + 22;
}

/** Twelve bars, Mesha to Meena, with the average line at 28. */
function savChart(d: ReportDoc, sav: number[], lagnaSign: number): void {
  const H = 112, labelH = 26;
  d.ensure(H + labelH + 30);
  const top = d.y + 12, base = top + H;
  const slot = d.width / 12;
  const max = Math.max(40, ...sav);
  const Y = (v: number) => base - (v / max) * H;
  d.line(d.left, base, d.right, base, COLOR.lineStrong, 0.7);
  sav.forEach((v, i) => {
    const x = d.left + i * slot + slot * 0.2, w = slot * 0.6;
    d.rect(x, Y(v), w, base - Y(v), { fill: v >= 28 ? COLOR.bhagwa : COLOR.bhagwaLight });
    d.text(String(v), x + w / 2, Y(v) - 3, { size: 8, bold: true, align: "center" });
    d.text(RASHIS_SA[i], x + w / 2, base + 10, { size: 6.9, color: COLOR.inkDim, align: "center" });
    const house = ((i - lagnaSign + 12) % 12) + 1;
    d.text(`House ${house}`, x + w / 2, base + 19, { size: 6.4, color: COLOR.muted, align: "center" });
  });
  d.line(d.left, Y(28), d.right, Y(28), COLOR.ink, 0.6, [2.5, 2.5]);
  d.text("28", d.right + 3, Y(28) + 2.5, { size: 6.8, color: COLOR.ink });
  d.y = base + labelH + 8;
}
