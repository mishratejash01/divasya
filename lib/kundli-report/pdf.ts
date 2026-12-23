// ============================================================================
//  DIVASYA · Complete Kundli report — the PDF (server only, pdf-lib)
//  Built with the app's report kit (lib/reports/pdf-kit.ts) and its vector
//  chart (lib/reports/chart.ts): no browser, so it runs inside a Vercel
//  function. Tables and charts print straight from the facts; the written
//  sections come from the writer, already through QA. Black text; colour
//  only for planet names and for meaning (green supportive, red care).
// ============================================================================

import { rgb, type RGB } from "pdf-lib";
import { A4, ReportDoc, type Cell, type Col } from "../reports/pdf-kit";
import { drawNorthChart, type ChartPlacement } from "../reports/chart";
import type { PeriodFact, ReportFacts } from "./facts";
import { SECTIONS } from "./plan";
import { TZ, MANTRA, GEMSTONE, YOGINI_PLANET, ratedPeriods, remedyPlan } from "./digest";
import {
  CARE_DIGNITY, CARE_HEX, DIGNITY_TEXT, GOOD_DIGNITY, GOOD_HEX, HOUSE_TOPIC, KARAKA_TEXT, PLANETS, PLANET_HEX,
  SIGNS, SIGNS_SA, STARS, STAR_LORD, VARGA_NAME, VARGA_USE, birthDateLong, clock, dateLong, dms, joinAnd, mod12,
  monthYear, ordinal, pname,
} from "./format";

const hex = (h: string): RGB => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const BLACK = rgb(0, 0, 0);
const GREY = hex("#55524c");
const RULE = hex("#bdb7ae");
const HEAD_FILL = hex("#f3f1ed");
const GOOD = hex(GOOD_HEX);
const CARE = hex(CARE_HEX);
const PC: Record<string, RGB> = Object.fromEntries(Object.entries(PLANET_HEX).map(([k, v]) => [k, hex(v)]));
const PLANET_RE = /\b(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\b/;
const BODY = 9.8;
const BORDER = 20;

const d8 = (iso: string) => dateLong(iso, TZ);
const range = (p: { start: string; end: string }) => `${d8(p.start)} to ${d8(p.end)}`;
const pcell = (id: string): Cell => ({ text: pname(id), bold: true, color: PC[id] ?? BLACK });
const digCell = (dig: string): Cell => ({ text: DIGNITY_TEXT[dig] ?? dig, color: GOOD_DIGNITY.has(dig) ? GOOD : CARE_DIGNITY.has(dig) ? CARE : BLACK });

interface Word { t: string; color: RGB; bold: boolean; space: boolean }

/** Layout helpers over the kit, in this report's black-and-rule style. */
class Writer {
  toc: { id: string; title: string; page: number }[] = [];
  constructor(public d: ReportDoc) {}

  section(id: string): void {
    const title = SECTIONS.find((s) => s.id === id)?.title ?? id;
    this.d.addPage();
    this.toc.push({ id, title, page: this.d.pages.length });
    const d = this.d;
    d.text(title, d.left, d.y + 20, { size: 20, bold: true, color: BLACK });
    d.y += 30;
    d.line(d.left, d.y, d.right, d.y, BLACK, 1.1);
    d.y += 16;
  }

  h2(s: string, o: { color?: RGB; keepWith?: number } = {}): void {
    const d = this.d;
    d.ensure(30 + (o.keepWith ?? 70));
    d.y += 8;
    this.richLine(s, 13.5, true, o.color);
    d.y += 6;
  }

  h3(s: string, keepWith = 50): void {
    const d = this.d;
    d.ensure(24 + keepWith);
    d.y += 5;
    this.richLine(s, 11.2, true);
    d.y += 3;
  }

  /** One heading line; planet names inside it keep their colour. */
  private richLine(s: string, size: number, bold: boolean, color?: RGB): void {
    const words = this.words(s, bold, color);
    this.flow(words, size, size * 1.35, this.d.left, this.d.right);
  }

  small(s: string): void {
    this.d.para(s, { size: 8.3, color: GREY, after: 6 });
  }

  /** Split text into words, colouring planet names and [[good:...]] / [[care:...]] phrases. */
  words(s: string, bold = false, color?: RGB): Word[] {
    const out: Word[] = [];
    let sp = false;
    for (const part of s.split(/(\[\[(?:good|care):[^\]]+\]\])/g)) {
      if (!part) continue;
      const m = /^\[\[(good|care):([^\]]+)\]\]$/.exec(part);
      if (m) {
        const c = m[1] === "good" ? GOOD : CARE;
        m[2].trim().split(/\s+/).forEach((t, i) => out.push({ t, color: c, bold: true, space: i > 0 || sp }));
        sp = false;
        continue;
      }
      for (const tok of part.split(/(\s+)/)) {
        if (!tok) continue;
        if (/^\s+$/.test(tok)) { sp = true; continue; }
        const pm = color ? null : PLANET_RE.exec(tok);
        if (pm) {
          const pre = tok.slice(0, pm.index), post = tok.slice(pm.index + pm[1].length);
          if (pre) { out.push({ t: pre, color: BLACK, bold, space: sp }); sp = false; }
          out.push({ t: pm[1], color: PC[pm[1].toLowerCase()], bold: true, space: sp });
          if (post) out.push({ t: post, color: BLACK, bold, space: false });
        } else out.push({ t: tok, color: color ?? BLACK, bold, space: sp });
        sp = false;
      }
    }
    return out;
  }

  /** Wrap and draw words between x0 and x1 at the cursor. */
  flow(words: Word[], size: number, lead: number, x0: number, x1: number): void {
    const d = this.d;
    const spaceW = d.measure("a a", size) - d.measure("aa", size);
    let line: { w: Word; x: number }[] = [];
    let x = x0;
    const flush = () => {
      d.ensure(lead);
      for (const { w, x: wx } of line) d.text(w.t, wx, d.y + size, { size, bold: w.bold, color: w.color });
      d.y += lead;
      line = []; x = x0;
    };
    for (const w of words) {
      const ww = d.measure(w.t, size, w.bold);
      const gap = line.length && w.space ? spaceW : 0;
      if (line.length && x + gap + ww > x1) { flush(); line.push({ w, x }); x += ww; continue; }
      line.push({ w, x: x + gap }); x += gap + ww;
    }
    if (line.length) flush();
  }

  para(s: string, o: { size?: number; after?: number; indent?: number } = {}): void {
    const size = o.size ?? BODY;
    this.flow(this.words(s), size, size * 1.5, this.d.left + (o.indent ?? 0), this.d.right);
    this.d.y += o.after ?? 6;
  }

  bullet(s: string): void {
    const d = this.d, size = BODY;
    d.ensure(size * 1.5);
    d.text("•", d.left + 4, d.y + size, { size, color: BLACK });
    this.flow(this.words(s), size, size * 1.5, d.left + 16, d.right);
    d.y += 2;
  }

  /** A written unit: paragraphs, "## " subheadings, "- " bullets. */
  narrative(text: string | undefined, sub: "h2" | "h3" = "h2"): void {
    if (!text) return;
    let para: string[] = [];
    const flushPara = () => { if (para.length) { this.para(para.join(" ")); para = []; } };
    for (const raw of text.split("\n")) {
      const line = raw.trim();
      if (!line) { flushPara(); continue; }
      const h = /^#{2,4}\s+(.*)$/.exec(line);
      if (h) { flushPara(); sub === "h2" ? this.h2(h[1].replace(/:$/, "")) : this.h3(h[1].replace(/:$/, "")); continue; }
      const b = /^[-•]\s+(.*)$/.exec(line);
      if (b) { flushPara(); this.bullet(b[1]); continue; }
      para.push(line.replace(/^#\s+/, ""));
    }
    flushPara();
    this.d.y += 4;
  }

  table(cols: Col[], rows: Cell[][], size = 8.8, highlight?: (i: number) => boolean): void {
    this.d.table(cols, rows, { size, headFill: HEAD_FILL, border: RULE, highlight });
  }

  /** Two-column key / value table. */
  kv(rows: [string, Cell][], size = 8.8): void {
    this.table([{ label: "", w: 150 }, { label: "", w: 350 }], rows.map(([k, v]) => [{ text: k, bold: true }, v]), size);
  }

  chart(x: number, y: number, size: number, asc: number, signs: Record<string, number>): void {
    const pl: ChartPlacement[] = PLANETS.map((id) => ({ abbr: pname(id), sign: signs[id], color: PC[id] }));
    drawNorthChart(this.d, x, y, size, asc, pl, { ascLabel: "Ascendant", ascColor: BLACK, numColor: GREY });
  }
}

const KAAL_NAME: Record<string, string> = {
  rahu_kaal: "Rahu Kaal", yamaganda: "Yamaganda", gulika: "Gulika Kaal", abhijit: "Abhijit Muhurta",
  brahma: "Brahma Muhurta", pratah_sandhya: "Morning twilight", godhuli: "Godhuli (cow-dust hour)", dur_muhurta: "Dur Muhurta", varjyam: "Varjyam", amrit_kaal: "Amrit Kaal",
};
const KAAL_GOOD = new Set(["abhijit", "brahma", "pratah_sandhya", "godhuli", "amrit_kaal"]);

const GLOSSARY: [string, string][] = [
  ["Ascendant", "The sign rising on the eastern horizon at birth; your 1st house."],
  ["Angle", "The 1st, 4th, 7th and 10th houses, the pillars of the chart."],
  ["Arudha", "A calculated point that shows how something appears to the world, as distinct from what it is."],
  ["Ashtakavarga", "A scoring system that gives each house points from the seven visible planets and the Ascendant; the total is always 337."],
  ["Aspect", "A planet's influence on a house it looks at. All planets look at the 7th house from themselves; Mars, Jupiter and Saturn have extra aspects."],
  ["Ayanamsa", "The difference between the tropical zodiac and the sidereal zodiac used in Indian astrology. This report uses the Lahiri value."],
  ["Birth star", "The star group (one of 27) the Moon occupied at birth."],
  ["Chara Karaka", "A role given to a planet by its degree in its sign, in the Jaimini tradition. The highest degree is the soul planet."],
  ["Combust", "A planet so close to the Sun that it is hidden in its glare."],
  ["Debilitated", "The sign where a planet is weakest."],
  ["Divisional chart", "A finer chart made by dividing each sign into parts, read for one area of life."],
  ["Dosha", "A pattern in the chart that asks for care."],
  ["Exalted", "The sign where a planet is strongest."],
  ["House", "One of twelve areas of life, counted from the Ascendant."],
  ["Kantaka and Ashtama Shani", "Saturn passing through the 4th or the 8th sign from the Moon."],
  ["Karana", "Half of a lunar day; one of the five limbs of the panchang."],
  ["Lord", "The planet that rules the sign on a house."],
  ["Moon sign", "The sign the Moon occupied at birth."],
  ["Navamsa", "The ninth divisional chart, read for marriage and inner strength."],
  ["Own sign", "A sign ruled by the planet itself, where it is comfortable and strong."],
  ["Panchang", "The Hindu almanac: lunar day, weekday, star, yoga and karana."],
  ["Planet period", "A stretch of time ruled by one planet in the Vimshottari system, divided into sub-periods and sub-sub-periods."],
  ["Quarter", "One of four parts of a birth star, each 3 degrees 20 minutes long."],
  ["Rahu and Ketu", "The north and south nodes of the Moon, the points where the Moon's path crosses the Sun's. They have no physical body and always move backwards."],
  ["Retrograde", "A planet's apparent backward motion as seen from Earth."],
  ["Root sign", "A sign where a planet works with special purpose (moolatrikona); stronger than a friendly sign."],
  ["Sade Sati", "About seven and a half years when Saturn passes through the signs either side of the Moon sign and the Moon sign itself."],
  ["Tithi", "The lunar day, one of thirty in a lunar month."],
  ["Transit", "The present movement of a planet through the signs, compared with the birth chart."],
  ["Trine", "The 1st, 5th and 9th houses, the houses of fortune."],
  ["Vargottama", "A planet in the same sign in the birth chart and the Navamsa; a mark of steadiness."],
  ["Vimshottari", "The 120-year cycle of planet periods, started from the lord of the birth star."],
  ["Yoga", "A combination of planets that produces a specific result."],
  ["Yogini periods", "A 36-year cycle of eight periods named after eight Yoginis, used to confirm timing."],
];

function howToRead(f: ReportFacts): string {
  const P = f.person;
  const when = P.tob ? `${P.tob} on ${birthDateLong(P.dob)}` : birthDateLong(P.dob);
  const timeNote = P.tob
    ? `Your birth time matters. The Ascendant moves about one degree every four minutes. Yours is at ${dms(f.asc.deg)} of ${SIGNS[f.asc.sign]}${f.asc.deg < 2 || f.asc.deg > 28 ? ", close to the edge of the sign, so check your recorded birth time: a few minutes either way could change the houses" : ", comfortably inside the sign, so a small error in the recorded time would not change the houses in this report"}.`
    : "Your birth time was not given, so noon was assumed. The Moon sign and the planet signs are reliable, but the Ascendant, the houses and the finer divisional charts are approximate. If you find your birth time, generate the report again.";
  return [
    `This report is a careful reading of one moment: ${when}, in ${P.placeLabel}. Everything in it starts from where the Sun, the Moon and the planets stood at that moment, seen from that place.`,
    "## What was calculated, and how",
    `The positions were calculated with the Swiss Ephemeris, the standard astronomical tables used by professional astrologers, and converted to the sidereal zodiac with the Lahiri ayanamsa, the correction used by the Government of India's calendar. At your birth this correction was ${dms(f.engine.ayanamsa)}. Houses are counted whole sign: the sign rising in the east is your 1st house, the next sign your 2nd, and so on round the circle.`,
    "Every position, strength, combination, period and date in this report was produced by the Divasya chart engine. The explanations draw on the classical Parashari tradition, in plain words. Where we use a simple rule of our own, for example to pick the best and toughest stretches of time, we say what the rule is.",
    "## The words we use",
    "- Ascendant: the sign rising on the eastern horizon when you were born. It shapes your body, temperament and the way you meet the world, and it is the starting point of the twelve houses.",
    "- Moon sign: the sign the Moon was in. It describes your mind, feelings and inner needs. Many Indian forecasts, including Sade Sati, are counted from it.",
    "- Birth star: one of the 27 star groups the Moon passes through each month. Your birth star sets the order of your planet periods.",
    "- House: one of twelve areas of life, from self and money to career and spiritual release.",
    "- Planet period: a stretch of years ruled by one planet (the Vimshottari system). Each main period is divided into sub-periods, and those into shorter sub-sub-periods.",
    "## Colour",
    "Text is black. Colour carries meaning only: [[good:green marks something supportive]], [[care:red marks something that asks for care]]. Each planet has its own colour so you can find it quickly in the charts and the text.",
    "## Dates and times",
    "Birth times are local time at the place of birth. All other dates are India time. Planet period dates are exact to the day; transit dates in the month-by-month section are exact to within a few minutes; dates in the long-range Sade Sati list are given to the month.",
    "## A word on use",
    "Astrology describes tendencies and timing, not fixed fate. Read this report as a map of your strengths and of the seasons in your life, then use your own judgement. Nothing here replaces advice from a doctor, lawyer or financial professional.",
    timeNote,
  ].join("\n\n");
}

function sameSpan(a: PeriodFact, now: number) { return Date.parse(a.start) <= now && now < Date.parse(a.end); }

export interface RenderResult { bytes: Uint8Array; pages: number }

/** The whole report. `text` holds the written units by id. */
export async function renderCompleteReport(f: ReportFacts, text: Record<string, string>): Promise<RenderResult> {
  const P = f.person;
  const d = await ReportDoc.create({
    title: P.name ? `Complete Kundli report: ${P.name}` : "Complete Kundli report",
    subject: "Complete Vedic birth chart report",
    runningTitle: "Complete Kundli report",
  });
  const w = new Writer(d);
  const g = f.planets;
  const now = Date.parse(f.generatedAt);
  const name = d.drawableName(P.name, "");
  if (name) d.runningTitle = `Complete Kundli report for ${name}`;

  // ── cover ────────────────────────────────────────────────────────────────
  d.addPage();
  const lh = 34, lw = (lh * d.logo.width) / d.logo.height;
  d.image(d.logo, (A4.w - lw) / 2, 62, lw, lh);
  d.text("Complete Kundli report", A4.w / 2, 140, { size: 15, bold: true, align: "center", color: BLACK });
  if (name) d.text(name, A4.w / 2, 176, { size: d.fit(name, d.width, 26, 14, true), bold: true, align: "center", color: BLACK });
  const born = `Born on ${birthDateLong(P.dob)}${P.tob ? ` at ${P.tob}` : ""}, ${P.placeLabel}`;
  d.text(born, A4.w / 2, 200, { size: d.fit(born, d.width, 11, 7.5), align: "center", color: BLACK });
  const cs = 300;
  w.chart((A4.w - cs) / 2, 222, cs, f.asc.sign, Object.fromEntries(PLANETS.map((p) => [p, g[p].sign])));
  const trio: [string, string][] = [["Ascendant", SIGNS[f.asc.sign]], ["Moon sign", SIGNS[f.moon.sign]], ["Birth star", STARS[f.moon.nakshatra]]];
  const tw = d.width / 3;
  trio.forEach(([k, v], i) => {
    const cx = d.left + tw * i + tw / 2;
    d.text(k, cx, 560, { size: 9.5, color: GREY, align: "center" });
    d.text(v, cx, 580, { size: 15, bold: true, align: "center", color: BLACK });
  });
  if (!P.tob) d.text("Birth time not given: noon assumed, so the Ascendant and houses are approximate.", A4.w / 2, 612, { size: 9, color: CARE, align: "center" });
  const foot = `Prepared on ${d8(f.generatedAt)}. Positions from the Swiss Ephemeris with the Lahiri ayanamsa, calculated by the Divasya chart engine.`;
  d.y = 720;
  for (const ln of d.wrap(foot, d.width - 60, 8.6)) { d.text(ln, A4.w / 2, d.y, { size: 8.6, color: GREY, align: "center" }); d.y += 13; }

  // ── contents (filled in at the end) ──────────────────────────────────────
  d.addPage();
  const tocPage = d.pages.length - 1;
  d.text("Contents", d.left, d.y + 20, { size: 20, bold: true, color: BLACK });
  d.y += 30;
  d.line(d.left, d.y, d.right, d.y, BLACK, 1.1);
  const tocTop = d.y + 26;

  // ── how to read ──────────────────────────────────────────────────────────
  w.section("read");
  w.narrative(howToRead(f));

  // ── summary ──────────────────────────────────────────────────────────────
  w.section("summary");
  w.narrative(text.summary, "h2");
  const rated = ratedPeriods(f);
  if (rated.length) {
    w.h2("Best and toughest times ahead", { keepWith: 120 });
    w.small("Our rule: a stretch is supportive when the planet ruling it is exalted, in its own or root sign, or placed in your 10th or 11th house; demanding when that planet sits in your 8th house or Saturn crosses your Moon sign (the peak of Sade Sati). Where both apply, it is marked demanding.");
    w.table([{ label: "When", w: 150 }, { label: "What is running", w: 160 }, { label: "Reading", w: 190 }],
      rated.map((r) => [range(r), r.label, { text: `${r.rating === "supportive" ? "Supportive" : "Demanding"}: ${r.reason}`, color: r.rating === "supportive" ? GOOD : CARE }]));
  }

  // ── charts ───────────────────────────────────────────────────────────────
  w.section("charts");
  w.para("These are North Indian style charts. The top centre diamond is always your 1st house, and the houses run anticlockwise from there. The small number in each house is the sign, from 1 for Aries to 12 for Pisces.");
  {
    const size = 238, gap = d.width - size * 2;
    d.ensure(size + 30);
    d.text("Birth chart", d.left + size / 2, d.y + 8, { size: 10.5, bold: true, align: "center", color: BLACK });
    d.text("Navamsa chart (ninth division)", d.left + size + gap + size / 2, d.y + 8, { size: 10.5, bold: true, align: "center", color: BLACK });
    d.y += 12;
    w.chart(d.left, d.y, size, f.asc.sign, Object.fromEntries(PLANETS.map((p) => [p, g[p].sign])));
    w.chart(d.left + size + gap, d.y, size, f.vargas.D9.asc, f.vargas.D9.planets);
    d.y += size + 10;
  }
  w.narrative(text.charts, "h2");

  // ── sixteen divisions ────────────────────────────────────────────────────
  w.section("vargas");
  w.narrative(text.vargas, "h2");
  {
    const list = Object.keys(f.vargas).filter((v) => v !== "D1" && v !== "D9");
    const size = 200, colW = d.width / 2, cellH = size + 50;
    for (let i = 0; i < list.length; i += 2) {
      d.ensure(cellH);
      for (let j = 0; j < 2 && i + j < list.length; j++) {
        const v = list[i + j], x0 = d.left + j * colW + (colW - size) / 2;
        d.text(VARGA_NAME[v], d.left + j * colW + colW / 2, d.y + 9, { size: 9.8, bold: true, align: "center", color: BLACK });
        w.chart(x0, d.y + 13, size, f.vargas[v].asc, f.vargas[v].planets);
        const cap = `${VARGA_USE[v]} Ascendant ${SIGNS[f.vargas[v].asc]}.`;
        d.wrap(cap, colW - 20, 7.8).slice(0, 2).forEach((ln, k) => d.text(ln, d.left + j * colW + colW / 2, d.y + size + 22 + k * 10, { size: 7.8, color: GREY, align: "center" }));
      }
      d.y += cellH;
    }
    const v1 = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12"], v2 = ["D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60"];
    const block = (vs: string[], cap: string) => {
      w.small(cap);
      w.table([{ label: "", w: 70 }, ...vs.map((v) => ({ label: v === "D1" ? "Birth" : ordinal(Number(v.slice(1))), w: 54 }))],
        [[{ text: "Ascendant", bold: true }, ...vs.map((v) => SIGNS[f.vargas[v].asc])], ...PLANETS.map((p) => [pcell(p), ...vs.map((v) => SIGNS[f.vargas[v].planets[p]])])], 7.6);
    };
    w.h2("Every planet in every division", { keepWith: 220 });
    block(v1, "Columns are the birth chart, then the 2nd, 3rd, 4th, 7th, 9th, 10th and 12th divisions.");
    block(v2, "Columns are the 16th, 20th, 24th, 27th, 30th, 40th, 45th and 60th divisions.");
  }

  // ── birth details and panchang ───────────────────────────────────────────
  w.section("birth");
  w.h2("Birth details");
  const lat = `${Math.abs(P.lat).toFixed(4)}° ${P.lat >= 0 ? "North" : "South"}`, lon = `${Math.abs(P.lon).toFixed(4)}° ${P.lon >= 0 ? "East" : "West"}`;
  w.kv([
    ["Name", P.name || "Not given"],
    ["Date of birth", birthDateLong(P.dob)],
    ["Time of birth", P.tob ? `${P.tob} local time` : "Not given (noon assumed)"],
    ["Place of birth", P.placeLabel],
    ["Latitude and longitude", `${lat}, ${lon}`],
    ["Time zone", P.tz],
    ["Ayanamsa (Lahiri)", dms(f.engine.ayanamsa)],
    ["Ascendant", `${SIGNS[f.asc.sign]} (${SIGNS_SA[f.asc.sign]}) at ${dms(f.asc.deg)}`],
    ["Moon sign", `${SIGNS[f.moon.sign]} (${SIGNS_SA[f.moon.sign]})`],
    ["Birth star", `${STARS[f.moon.nakshatra]}, quarter ${f.moon.pada}, ruled by ${pname(STAR_LORD[f.moon.nakshatra % 9])}`],
  ]);
  if (f.panchang) {
    const pn = f.panchang, tz = P.tz;
    w.h2("The panchang of your birth day");
    w.kv([
      ["Weekday", pn.weekday],
      ["Lunar day (tithi)", `${pn.tithi}, ${pn.paksha}`],
      ["Star of the day", pn.nakshatra],
      ["Yoga of the day", pn.yoga],
      ["Karana", pn.karana],
      ["Lunar month", pn.month || "Not available"],
      ["Sunrise and sunset", pn.sunrise && pn.sunset ? `${clock(pn.sunrise, tz)} and ${clock(pn.sunset, tz)}` : "Not available"],
      ["Moonrise and moonset", `${pn.moonrise ? clock(pn.moonrise, tz) : "none that day"} and ${pn.moonset ? clock(pn.moonset, tz) : "none that day"}`],
    ]);
    if (pn.kaals.length) {
      w.h2("Time windows on your birth day", { keepWith: 100 });
      w.table([{ label: "Window", w: 200 }, { label: "From", w: 100 }, { label: "To", w: 100 }, { label: "Nature", w: 100 }],
        pn.kaals.map((k) => [KAAL_NAME[k.code] ?? k.code, clock(k.start, tz), clock(k.end, tz), KAAL_GOOD.has(k.code) ? { text: "Favourable", color: GOOD } : { text: "Avoided for new starts", color: CARE }]));
    }
  }
  w.narrative(text.birth, "h2");

  // ── positions ────────────────────────────────────────────────────────────
  w.section("positions");
  const notes = (id: string) => {
    const p = g[id];
    return [p.retro && id !== "rahu" && id !== "ketu" ? "Retrograde" : "", p.combust ? "Combust" : "", p.vargottama ? "Vargottama" : ""].filter(Boolean).join(", ");
  };
  w.table(
    [{ label: "Planet", w: 64 }, { label: "Sign", w: 70 }, { label: "Degree", w: 48, align: "right" }, { label: "House", w: 38, align: "right" },
      { label: "Birth star", w: 88 }, { label: "Quarter", w: 42, align: "right" }, { label: "Dignity", w: 82 }, { label: "Notes", w: 70 }],
    [
      [{ text: "Ascendant", bold: true }, SIGNS[f.asc.sign], dms(f.asc.deg), "1", STARS[f.asc.nakshatra], String(f.asc.pada), "", ""],
      ...PLANETS.map((id): Cell[] => [pcell(id), SIGNS[g[id].sign], dms(g[id].deg), String(g[id].house), STARS[g[id].nakshatra], String(g[id].pada), digCell(g[id].dignity), notes(id)]),
    ], 8.4);
  w.h2("The twelve houses at a glance", { keepWith: 200 });
  w.table([{ label: "House", w: 40, align: "right" }, { label: "Sign", w: 70 }, { label: "Lord", w: 62 }, { label: "Lord sits in", w: 62 }, { label: "Planets", w: 150 }, { label: "Score", w: 40, align: "right" }],
    f.houses.map((h): Cell[] => [String(h.house), SIGNS[h.sign], pcell(h.lord), `${ordinal(h.lordHouse)} house`, h.planets.map(pname).join(", ") || "None",
      { text: String(h.sav), color: h.sav >= 28 ? GOOD : h.sav < 25 ? CARE : BLACK }]), 8.4);
  w.h2("Aspects", { keepWith: 160 });
  w.small("Every planet looks at the 7th house from itself; Mars also looks at the 4th and 8th, Jupiter at the 5th and 9th, and Saturn at the 3rd and 10th.");
  w.table([{ label: "Planet", w: 90 }, { label: "Looks at your houses", w: 410 }], PLANETS.map((id) => [pcell(id), joinAnd(g[id].aspects.map(ordinal))]), 8.6);
  w.narrative(text.positions, "h2");

  // ── pillars ──────────────────────────────────────────────────────────────
  w.section("pillars");
  w.narrative(text.pillars, "h2");

  // ── planets ──────────────────────────────────────────────────────────────
  w.section("planets");
  w.para("Each planet below starts with its facts, then what it means for you.");
  for (const id of PLANETS) {
    const p = g[id];
    w.h2(pname(id), { color: PC[id], keepWith: 220 });
    w.kv([
      ["Sign and degree", `${SIGNS[p.sign]} at ${dms(p.deg)}`],
      ["House", `${ordinal(p.house)} (${HOUSE_TOPIC[p.house - 1]})`],
      ["Birth star", `${STARS[p.nakshatra]}, quarter ${p.pada}`],
      ["Dignity", digCell(p.dignity)],
      ["Rules", p.rules.length ? `${joinAnd(p.rules.map(ordinal))} house${p.rules.length > 1 ? "s" : ""}` : "No sign (a shadow planet)"],
      ["Looks at", `${joinAnd(p.aspects.map(ordinal))} house${p.aspects.length > 1 ? "s" : ""}`],
      ["Navamsa", `${SIGNS[p.d9.sign]} (${DIGNITY_TEXT[p.d9.dignity]})`],
      ["Career chart (Dasamsa)", `${SIGNS[p.d10.sign]} (${DIGNITY_TEXT[p.d10.dignity]})`],
      ...(notes(id) ? [["Notes", notes(id)] as [string, Cell]] : []),
    ], 8.5);
    w.narrative(text[`planet_${id}`], "h3");
  }

  // ── houses ───────────────────────────────────────────────────────────────
  w.section("houses");
  w.h2("House strength scores");
  w.small(`Ashtakavarga points for each house, out of a total of ${f.savTotal}. 28 is average; green is strong, red is weak.`);
  w.table([{ label: "House", w: 60 }, ...f.houses.map((h) => ({ label: String(h.house), w: 36, align: "center" as const }))],
    [[{ text: "Score", bold: true }, ...f.houses.map((h): Cell => ({ text: String(h.sav), color: h.sav >= 28 ? GOOD : h.sav < 25 ? CARE : BLACK }))]], 8.6);
  for (const h of f.houses) {
    w.h2(`The ${ordinal(h.house)} house: ${SIGNS[h.sign]}`, { keepWith: 90 });
    w.narrative(text[`house_${h.house}`], "h3");
  }

  // ── life areas ───────────────────────────────────────────────────────────
  w.section("career");
  {
    const size = 210;
    d.ensure(size + 30);
    d.text("Career chart (Dasamsa)", A4.w / 2, d.y + 8, { size: 10.5, bold: true, align: "center", color: BLACK });
    w.chart((A4.w - size) / 2, d.y + 12, size, f.vargas.D10.asc, f.vargas.D10.planets);
    d.y += size + 22;
  }
  w.narrative(text.career, "h2");
  w.section("love");
  w.narrative(text.love, "h2");
  w.section("health");
  w.narrative(text.health, "h2");

  // ── planet periods ───────────────────────────────────────────────────────
  w.section("periods");
  w.h2("Your main periods", { keepWith: 200 });
  w.table([{ label: "Main period", w: 130 }, { label: "Begins", w: 130 }, { label: "Ends", w: 130 }, { label: "Years", w: 50, align: "right" }, { label: "", w: 60, align: "right" }],
    f.vimshottari.map((m): Cell[] => [pcell(m.lord), d8(m.start), d8(m.end), ((Date.parse(m.end) - Date.parse(m.start)) / (365.25 * 86400000)).toFixed(1), sameSpan(m, now) ? { text: "Running", bold: true } : ""]),
    8.6, (i) => sameSpan(f.vimshottari[i], now));
  w.small("The first main period began before birth; only the part after your birth was lived.");
  const mi = f.vimshottari.findIndex((m) => sameSpan(m, now));
  for (const m of f.vimshottari.slice(Math.max(0, mi), Math.max(0, mi) + 2)) {
    w.h2(`Sub-periods of the ${pname(m.lord)} main period`, { keepWith: 200 });
    w.table([{ label: "Sub-period", w: 160 }, { label: "Begins", w: 140 }, { label: "Ends", w: 140 }, { label: "", w: 60, align: "right" }],
      (m.children ?? []).map((a): Cell[] => [pcell(a.lord), d8(a.start), d8(a.end), sameSpan(a, now) ? { text: "Running", bold: true } : ""]), 8.6,
      (i) => !!m.children && sameSpan(m.children[i], now));
  }
  const curAd = f.vimshottari[mi]?.children?.findIndex((a) => sameSpan(a, now)) ?? -1;
  if (mi >= 0 && curAd >= 0) {
    const ads = f.vimshottari[mi].children!.slice(curAd, curAd + 2);
    for (const a of ads) {
      if (!a.children) continue;
      w.h2(`Sub-sub-periods of ${pname(f.vimshottari[mi].lord)} and ${pname(a.lord)}`, { keepWith: 180 });
      w.table([{ label: "Sub-sub-period", w: 160 }, { label: "Begins", w: 140 }, { label: "Ends", w: 140 }, { label: "", w: 60, align: "right" }],
        a.children.map((x): Cell[] => [pcell(x.lord), d8(x.start), d8(x.end), sameSpan(x, now) ? { text: "Running", bold: true } : ""]), 8.4,
        (i) => sameSpan(a.children![i], now));
    }
  }
  w.narrative(text.periods, "h2");

  // ── Yogini ───────────────────────────────────────────────────────────────
  w.section("yogini");
  const yog = f.yogini.filter((m) => Date.parse(m.end) > Date.parse(f.vimshottari[0]?.start ?? "1900-01-01") && Date.parse(m.start) < now + 40 * 365.25 * 86400000);
  w.table([{ label: "Yogini", w: 110 }, { label: "Linked planet", w: 90 }, { label: "Begins", w: 120 }, { label: "Ends", w: 120 }, { label: "", w: 60, align: "right" }],
    yog.map((m): Cell[] => [{ text: m.lord, bold: true }, YOGINI_PLANET[m.lord] ? pcell(YOGINI_PLANET[m.lord].toLowerCase()) : "", d8(m.start), d8(m.end), sameSpan(m, now) ? { text: "Running", bold: true } : ""]),
    8.6, (i) => sameSpan(yog[i], now));
  const ycur = f.yogini.find((m) => sameSpan(m, now));
  if (ycur?.children) {
    w.h2(`Sub-periods of ${ycur.lord}`, { keepWith: 160 });
    w.table([{ label: "Sub-period", w: 160 }, { label: "Begins", w: 140 }, { label: "Ends", w: 140 }, { label: "", w: 60, align: "right" }],
      ycur.children.map((x): Cell[] => [{ text: x.lord, bold: true }, d8(x.start), d8(x.end), sameSpan(x, now) ? { text: "Running", bold: true } : ""]), 8.4,
      (i) => sameSpan(ycur.children![i], now));
  }
  w.narrative(text.yogini, "h2");

  // ── next 12 months ───────────────────────────────────────────────────────
  w.section("months");
  {
    const leaf = (ps: PeriodFact[] | undefined, at: number): PeriodFact[] => {
      const p = ps?.find((x) => Date.parse(x.start) <= at && at < Date.parse(x.end));
      return p ? [p, ...leaf(p.children, at)] : [];
    };
    const cell = (s: { sign: number; retro: boolean }, id: string) => `${SIGNS[s.sign]} (${ordinal(mod12(s.sign - f.asc.sign) + 1)})${s.retro && id !== "rahu" && id !== "ketu" ? ", retrograde" : ""}`;
    w.h2("The year at a glance", { keepWith: 220 });
    w.small("Planet periods and transit signs on the 15th of each month, with the house from your Ascendant in brackets.");
    w.table([{ label: "Month", w: 70 }, { label: "Planet period", w: 110 }, { label: "Yogini", w: 66 }, { label: "Saturn", w: 70 }, { label: "Jupiter", w: 70 }, { label: "Rahu", w: 60 }, { label: "Mars", w: 64 }],
      f.year.monthly.map((m): Cell[] => {
        const at = Date.parse(`${m.month}-15T06:00:00Z`);
        const chain = leaf(f.vimshottari, at).map((p) => pname(p.lord)).join(", ");
        const yc = leaf(f.yogini, at).map((p) => p.lord).join(", ");
        return [{ text: monthYear(`${m.month}-15T06:00:00Z`, TZ), bold: true }, chain, yc, cell(m.signs.saturn, "saturn"), cell(m.signs.jupiter, "jupiter"), cell(m.signs.rahu, "rahu"), cell(m.signs.mars, "mars")];
      }), 7.6);
    if (f.year.events.length) {
      w.h2("Dates to note", { keepWith: 160 });
      w.table([{ label: "Date", w: 120 }, { label: "Event", w: 380 }],
        f.year.events.map((e): Cell[] => [d8(e.at), e.kind === "ingress"
          ? `${pname(e.planet)} enters ${SIGNS[e.sign]}, your ${ordinal(mod12(e.sign - f.asc.sign) + 1)} house${e.retro ? ", while retrograde" : ""}`
          : `${pname(e.planet)} turns ${e.direction} in ${SIGNS[e.sign]}, your ${ordinal(mod12(e.sign - f.asc.sign) + 1)} house`]), 8.4);
    }
  }
  w.narrative(text.months, "h2");

  // ── doshas and Sade Sati ─────────────────────────────────────────────────
  w.section("doshas");
  const mg = f.checks.mangal;
  w.h2("Mars check (Mangal dosha)", { keepWith: 120 });
  const mres = (h: number | null) => h == null ? { text: "Unknown (no birth time)", color: GREY } : [1, 2, 4, 7, 8, 12].includes(h) ? { text: "In a dosha house", color: CARE } : { text: "Clear", color: GOOD };
  w.table([{ label: "Counted from", w: 160 }, { label: "Mars is in house", w: 140, align: "right" }, { label: "Result", w: 200 }],
    [["Ascendant", mg.houses.lagna == null ? "Unknown" : String(mg.houses.lagna), mres(mg.houses.lagna)], ["Moon", String(mg.houses.moon), mres(mg.houses.moon)], ["Venus", String(mg.houses.venus), mres(mg.houses.venus)]]);
  w.para(mg.manglik ? `Result: [[care:present]], from ${mg.strength} of the 3 reference points.` : mg.cancelled ? `Result: present but [[good:cancelled]], because Mars is in its ${mg.cancellation === "exalted" ? "exaltation" : "own sign"}.` : "Result: [[good:not present]].");
  const cycles = f.sadeSati.cycles.filter((c) => Date.parse(c.end) > Date.parse(f.vimshottari[0]?.start ?? "1900-01-01"));
  if (cycles.length) {
    w.h2("Sade Sati in your lifetime", { keepWith: 140 });
    const PH: Record<string, string> = { rising: "First phase (12th from the Moon)", peak: "Peak (on the Moon sign)", setting: "Last phase (2nd from the Moon)" };
    for (const c of cycles) {
      const running = Date.parse(c.start) <= now && now < Date.parse(c.end);
      w.h3(`${running ? "Current" : Date.parse(c.end) < now ? "Past" : "Next"} Sade Sati: ${monthYear(c.start, TZ)} to ${monthYear(c.end, TZ)}`, 80);
      w.table([{ label: "Phase", w: 200 }, { label: "Saturn in", w: 100 }, { label: "From", w: 100 }, { label: "To", w: 100 }],
        c.phases.map((p): Cell[] => [PH[p.phase], SIGNS[p.sign], monthYear(p.start, TZ), monthYear(p.end, TZ)]), 8.4);
    }
  }
  if (f.sadeSati.small.length) {
    w.h2("Saturn in the 4th and 8th from the Moon", { keepWith: 120 });
    w.table([{ label: "Transit", w: 220 }, { label: "Saturn in", w: 100 }, { label: "From", w: 90 }, { label: "To", w: 90 }],
      f.sadeSati.small.map((s): Cell[] => [`${ordinal(s.fromMoon)} from the Moon (${s.fromMoon === 4 ? "Kantaka" : "Ashtama"} Shani)`, SIGNS[mod12(f.moon.sign + s.fromMoon - 1)], monthYear(s.start, TZ), monthYear(s.end, TZ)]), 8.4);
  }
  w.narrative(text.doshas, "h2");

  // ── yogas ────────────────────────────────────────────────────────────────
  w.section("yogas");
  if (f.yogas.length) {
    w.table([{ label: "Yoga", w: 140 }, { label: "Formed by", w: 260 }, { label: "Nature", w: 100 }],
      f.yogas.map((y): Cell[] => [{ text: y.name, bold: true },
        y.factors.map((x) => x.replace(/\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\b/g, (m) => pname(m)).replace(/\s*[—–]\s*.*/, "").replace(/\+/g, " and ").replace(/ in (\d+)$/, (_m, s) => ` in ${SIGNS[Number(s)]}`).replace(/\bkendra\b/g, "an angle").replace(/house (\d+)/g, (_m, n) => `the ${ordinal(Number(n))} house`)).join("; "),
        y.benefic ? { text: "Supportive", color: GOOD } : { text: "Asks for care", color: CARE }]), 8.6);
  }
  w.narrative(text.yogas, "h2");

  // ── soul purpose ─────────────────────────────────────────────────────────
  w.section("soul");
  w.table([{ label: "Role", w: 170 }, { label: "Planet", w: 100 }, { label: "Degree in sign", w: 110, align: "right" }, { label: "Navamsa sign", w: 120 }],
    Object.entries(f.karakas).map(([r, p]): Cell[] => [KARAKA_TEXT[r] ?? r, pcell(p), dms(p === "rahu" ? 30 - g[p].deg : g[p].deg), SIGNS[g[p].d9.sign]]), 8.6);
  w.small("Rahu is counted backwards (30 degrees less its position), as the tradition requires.");
  w.kv([["Public image (Arudha of the Ascendant)", `${SIGNS[f.arudhaLagna]}, your ${ordinal(mod12(f.arudhaLagna - f.asc.sign) + 1)} house`],
    ["How partnerships appear (Arudha of the 7th)", SIGNS[f.bhavaArudhas[6]]], ["How your career appears (Arudha of the 10th)", SIGNS[f.bhavaArudhas[9]]]], 8.6);
  w.narrative(text.soul, "h2");

  // ── remedies ─────────────────────────────────────────────────────────────
  w.section("remedies");
  const rp = remedyPlan(f);
  w.h2("Your remedy plan", { keepWith: 160 });
  w.table([{ label: "For", w: 70 }, { label: "Mantra", w: 120 }, { label: "Meaning", w: 120 }, { label: "Day", w: 64 }, { label: "Why in your chart", w: 126 }],
    rp.planets.map((p): Cell[] => [pcell(p.id), MANTRA[p.id].mantra, MANTRA[p.id].meaning, MANTRA[p.id].day, p.why]), 8.2);
  w.table([{ label: "Day", w: 80 }, { label: "Give", w: 330 }, { label: "For", w: 90 }],
    rp.planets.map((p): Cell[] => [MANTRA[p.id].day, MANTRA[p.id].give, pcell(p.id)]), 8.4);
  const gem = GEMSTONE[rp.ascLord];
  w.kv([["Fasting day", `${rp.fastingDay} (the day of your Ascendant lord, ${pname(rp.ascLord)})`],
    ["Gemstone rule", `Only the Ascendant lord's stone: ${gem.stone}, set in ${gem.metal}, on the ${gem.finger}, first worn on a ${rp.gem.day} morning, after consulting an experienced astrologer in person.`],
    ...(rp.gem.caution ? [["Caution", { text: `${rp.gem.caution}; take expert advice before wearing it.`, color: CARE }] as [string, Cell]] : [])], 8.6);
  w.narrative(text.remedies, "h2");

  // ── glossary and close ───────────────────────────────────────────────────
  w.section("glossary");
  w.para("The terms used in this report, in plain words.");
  w.table([{ label: "Term", w: 140 }, { label: "Meaning", w: 360 }], GLOSSARY.map(([a, b]) => [{ text: a, bold: true }, b]), 8.6);
  w.h2("A closing word", { keepWith: 60 });
  w.para("A chart is a map, not a verdict. It shows the ground you walk on, where it is easy and where it climbs. How you walk is yours. Use this report to understand your seasons, lean on your strengths and prepare for the steeper stretches, and come back to it when a new period begins.");

  // ── contents, border, page numbers ───────────────────────────────────────
  d.page = d.pages[tocPage];
  let ty = tocTop;
  for (const t of w.toc) {
    d.text(t.title, d.left, ty, { size: 10.5, color: BLACK });
    const tw2 = d.measure(t.title, 10.5);
    const pg = String(t.page);
    const pw = d.measure(pg, 10.5);
    d.line(d.left + tw2 + 6, ty - 2, d.right - pw - 6, ty - 2, RULE, 0.5, [1, 2.5]);
    d.text(pg, d.right, ty, { size: 10.5, color: BLACK, align: "right" });
    ty += 24;
  }
  const n = d.pages.length;
  d.pages.forEach((p, i) => {
    d.page = p;
    d.rect(BORDER, BORDER, A4.w - BORDER * 2, A4.h - BORDER * 2, { stroke: BLACK, sw: 0.6 });
    d.text(`Page ${i + 1} of ${n}`, A4.w / 2, A4.h - BORDER - 12, { size: 8, color: BLACK, align: "center" });
  });
  const bytes = await d.pdf.save();
  return { bytes, pages: n };
}

