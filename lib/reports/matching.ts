// ============================================================================
//  DIVASYA · Reports — the Kundli Matching PDF (A4, two pages)
//  Both people, the 36-point score and verdict, the eight kootas with what
//  each one measures, then Nadi, Bhakoot and Mangal dosha in plain words.
//  Built from the same analyseMatch() result the matching screen shows.
// ============================================================================

import type { MangalResult } from "../matching/mangal";
import type { MatchResult, PersonSummary } from "./match";
import { COLOR, ReportDoc, birthDate, coverBand, ephemerisCredit, longDate, type Cell } from "./pdf-kit";
import { KOOTA_MEANING, NADI_NAME, VERDICT_COPY, fmtPts, mangalLabel, moonLord } from "./copy";

const BHAKOOT_THEME: Record<string, string> = {
  "2/12": "The 2/12 placement is traditionally linked with strain over money and family.",
  "5/9": "The 5/9 placement is traditionally linked with differing outlooks and concerns about children.",
  "6/8": "The 6/8 placement is traditionally linked with friction and health worries.",
};

export interface MatchingReportInput { match: MatchResult; generatedAt?: Date }

export async function buildMatchingReport({ match: m, generatedAt = new Date() }: MatchingReportInput): Promise<Uint8Array> {
  const generated = `Generated on ${longDate(generatedAt)}`;
  const d = await ReportDoc.create({
    // document metadata is Unicode, so the names go in as typed
    title: `Kundli Matching: ${m.groom.name || "Groom"} and ${m.bride.name || "Bride"}`,
    subject: "Ashtakoota Guna Milan compatibility report",
    runningTitle: "Kundli Matching",
  });
  // Page text only has the Latin font: a name it cannot draw becomes the role,
  // so no sentence is left starting with "'s chart".
  const gName = d.drawableName(m.groom.name, "Groom"), bName = d.drawableName(m.bride.name, "Bride");
  d.runningTitle = `Kundli Matching · ${gName} and ${bName}`;

  // ── page 1 ──────────────────────────────────────────────────────────────
  d.addPage();
  coverBand(d, "Kundli Matching report", generated);
  d.para(`${gName} and ${bName}`, { size: 22, bold: true, leading: 28, after: 0 });
  d.para("Ashtakoota Guna Milan, Nadi and Bhakoot, and Mangal dosha", { size: 10, color: COLOR.inkDim, after: 14 });

  // the two people
  const gap = 10, cw = (d.width - gap) / 2;
  const top = d.y;
  const h1 = personCard(d, d.left, top, cw, "Groom", gName, m.groom, m.mangal.groom, m.nadi.groom);
  const h2 = personCard(d, d.left + cw + gap, top, cw, "Bride", bName, m.bride, m.mangal.bride, m.nadi.bride);
  d.y = top + Math.max(h1, h2) + 14;

  // score
  const [vTitle, vLine] = VERDICT_COPY[m.verdict];
  const sh = 74;
  d.ensure(sh + 10);
  d.rect(d.left, d.y, d.width, sh, { fill: COLOR.tint, r: 6 });
  const scoreW = d.text(fmtPts(m.total), d.left + 18, d.y + 46, { size: 34, bold: true, color: COLOR.bhagwa });
  d.text("/ 36", d.left + 22 + scoreW, d.y + 46, { size: 13, color: COLOR.muted });
  d.text("Guna Milan score", d.left + 18, d.y + 62, { size: 8, color: COLOR.muted });
  const vx = d.left + 150;
  d.text(vTitle, vx, d.y + 27, { size: 13.5, bold: true });
  d.text(vLine, vx, d.y + 42, { size: 8.8, color: COLOR.inkDim });
  const barW = d.right - 18 - vx;
  d.rect(vx, d.y + 52, barW, 6, { fill: COLOR.white, r: 3 });
  d.rect(vx, d.y + 52, Math.max(6, (barW * m.total) / 36), 6, { fill: COLOR.bhagwa, r: 3 });
  d.line(vx + (barW * 18) / 36, d.y + 49, vx + (barW * 18) / 36, d.y + 61, COLOR.ink, 0.8);
  d.text("18", vx + (barW * 18) / 36, d.y + 68, { size: 6.5, color: COLOR.muted, align: "center" });
  d.y += sh + 6;

  d.heading("The eight kootas", { keepWith: 220 });
  d.table(
    [{ label: "Koota", w: 86 }, { label: "What it looks at", w: 330 }, { label: "Points", w: 83, align: "right" }],
    [
      ...m.kootas.map((k): Cell[] => [
        { text: k.koota, bold: true },
        KOOTA_MEANING[k.id] ?? "",
        { text: `${fmtPts(k.points)} of ${k.max}`, bold: true, color: k.points === 0 ? COLOR.avoid : k.points === k.max ? COLOR.good : COLOR.ink },
      ]),
      [{ text: "Total", bold: true }, "", { text: `${fmtPts(m.total)} of 36`, bold: true, color: COLOR.bhagwa }],
    ],
  );

  // ── page 2: the doshas ──────────────────────────────────────────────────
  d.heading("Nadi", { keepWith: 70 });
  d.para(nadiText(m, gName, bName), { size: 9.4, color: COLOR.inkDim, after: 4 });

  d.heading("Bhakoot", { keepWith: 70 });
  d.para(bhakootText(m), { size: 9.4, color: COLOR.inkDim, after: 4 });

  d.heading("Mangal dosha", {
    keepWith: 140,
    sub: "Mars's house counted from the Lagna, the Moon and Venus. Houses 1, 2, 4, 7, 8 and 12 carry the dosha (the South Indian list, which includes the 2nd).",
  });
  const cell = (mr: MangalResult, ref: "lagna" | "moon" | "venus"): Cell => {
    const h = mr.houses[ref];
    if (h == null) return { text: "Time not known", color: COLOR.muted };
    return mr.triggered.includes(ref) ? { text: `House ${h}, dosha`, bold: true, color: COLOR.avoid } : `House ${h}`;
  };
  d.table(
    [{ label: "Person", w: 92 }, { label: "From Lagna", w: 88 }, { label: "From Moon", w: 88 }, { label: "From Venus", w: 88 }, { label: "Result", w: 143 }],
    ([[gName, m.mangal.groom], [bName, m.mangal.bride]] as const).map(([n, mr]): Cell[] => [
      { text: n, bold: true }, cell(mr, "lagna"), cell(mr, "moon"), cell(mr, "venus"),
      { text: mangalLabel(mr), bold: true, color: mr.manglik ? COLOR.avoid : COLOR.good },
    ]),
  );
  d.para(pairText(m, gName, bName), { size: 9.4, color: COLOR.inkDim, after: 4 });

  d.heading("Reading this report", { keepWith: 50 });
  d.para("Guna Milan compares the two Moons only. A full reading also weighs both birth charts, the 7th house and its lord, and the dashas each person is running. Use this report as a guide for that conversation, not as the last word.",
    { size: 9.4, color: COLOR.inkDim });

  return d.finish(ephemerisCredit(m.precision), generated);
}

function personCard(d: ReportDoc, x: number, y: number, w: number, role: string, name: string, p: PersonSummary, mangal: MangalResult, nadi: keyof typeof NADI_NAME): number {
  const pad = 12;
  const rows: [string, string][] = [
    ["Born", `${birthDate(p.dob).replace(/^\w+, /, "")}${p.tob ? `, ${p.tob}` : ""}`],
    ["Lagna", p.approximate ? `${p.lagna.sign} (approximate)` : p.lagna.sign],
    ["Moon sign", p.moon.rashi],
    ["Nakshatra", `${p.moon.nakshatra}, pada ${p.moon.pada}`],
    ["Nadi", NADI_NAME[nadi]],
    ["Mangal dosha", mangalLabel(mangal)],
  ];
  const placeLines = d.wrap(p.place, w - pad * 2, 8.2).slice(0, 2);
  const h = 44 + placeLines.length * 11 + 6 + rows.length * 15 + (p.approximate ? 13 : 0) + 6;
  d.rect(x, y, w, h, { stroke: COLOR.lineStrong, sw: 0.7, r: 5 });
  d.rect(x, y, w, 3, { fill: COLOR.bhagwa });
  d.text(role, x + pad, y + 18, { size: 8.2, color: COLOR.bhagwa, bold: true });
  d.text(d.wrap(name, w - pad * 2, 12.5, true)[0] ?? role, x + pad, y + 35, { size: 12.5, bold: true });
  let yy = y + 48;
  placeLines.forEach((l) => { d.text(l, x + pad, yy, { size: 8.2, color: COLOR.muted }); yy += 11; });
  yy += 4;
  rows.forEach(([a, b]) => {
    d.line(x + pad, yy - 2, x + w - pad, yy - 2, COLOR.line, 0.5);
    d.text(a, x + pad, yy + 9, { size: 8.4, color: COLOR.muted });
    d.text(b, x + w - pad, yy + 9, { size: 8.6, bold: true, align: "right", color: a === "Mangal dosha" && mangal.manglik ? COLOR.avoid : COLOR.ink });
    yy += 15;
  });
  if (p.approximate) d.text("Birth time not known: noon assumed.", x + pad, yy + 8, { size: 7.6, color: COLOR.avoid });
  return h;
}

function nadiText(m: MatchResult, g: string, b: string): string {
  const n = m.nadi;
  if (!n.dosha) {
    return `${g}'s Moon is in ${NADI_NAME[n.groom]} nadi and ${b}'s in ${NADI_NAME[n.bride]} nadi. Different nadis score the full 8 points: the tradition reads this as well-matched constitutions and good health for the couple and their children.`;
  }
  const base = `Both Moons are in ${NADI_NAME[n.groom]} nadi. The same nadi is Nadi dosha and scores 0 of 8, the most weighted koota, traditionally linked with health and children.`;
  if (n.exception === "same_rashi") return `${base} A classical exception applies: both Moons are in ${m.groom.moon.rashi} but in different nakshatras, and many jyotishis treat the dosha as cancelled.`;
  if (n.exception === "same_nakshatra_other_rashi") return `${base} A classical exception applies: both Moons are in ${m.groom.moon.nakshatra} but in different rashis, and many jyotishis treat the dosha as cancelled.`;
  if (n.exception === "same_nakshatra_other_pada") return `${base} A classical exception applies: both Moons are in ${m.groom.moon.nakshatra} but in different padas, and many jyotishis treat the dosha as cancelled.`;
  return `${base} None of the classical exceptions applies, so families usually ask a jyotishi to study both full charts before deciding.`;
}

function bhakootText(m: MatchResult): string {
  const bk = m.bhakoot;
  const where = `The Moon signs, ${m.groom.moon.rashi} and ${m.bride.moon.rashi}, sit ${bk.pair} from each other (counted from the groom's Moon to the bride's and back).`;
  if (!bk.dosha) return `${where} This is a favourable distance and scores the full 7 points: harmony in family life, affection and shared prosperity.`;
  const norm = bk.pair.split("/").map(Number).sort((a, b) => a - b).join("/");
  const theme = BHAKOOT_THEME[norm === "2/12" ? "2/12" : norm === "5/9" ? "5/9" : "6/8"];
  const lg = moonLord(m.groom.moon.rashiIndex), lb = moonLord(m.bride.moon.rashiIndex);
  const why = bk.reason === "same_lord"
    ? `Both rashis are ruled by ${lg}, which classical texts accept as cancelling the dosha.`
    : bk.reason === "friendly_lords"
      ? `Their lords, ${lg} and ${lb}, are natural friends, which classical texts accept as cancelling the dosha.`
      : "No cancelling condition (the same or friendly rashi lords) applies.";
  return `${where} This is Bhakoot dosha and scores 0 of 7. ${theme} ${why}`;
}

function pairText(m: MatchResult, g: string, b: string): string {
  switch (m.mangal.pair.status) {
    case "mutual": return "Both charts carry Mangal dosha, and two manglik charts balance each other: the tradition treats the pair as matched on this point.";
    case "groom_only": return `${g}'s chart carries Mangal dosha and ${b}'s does not. This is the mismatch the tradition warns about; its strength and the remedies are usually weighed with a jyotishi.`;
    case "bride_only": return `${b}'s chart carries Mangal dosha and ${g}'s does not. This is the mismatch the tradition warns about; its strength and the remedies are usually weighed with a jyotishi.`;
    default: return "Neither chart carries an active Mangal dosha, so there is nothing to balance on this point.";
  }
}
