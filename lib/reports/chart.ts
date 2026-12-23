// ============================================================================
//  DIVASYA · Reports — North-Indian (diamond) chart in vector lines
//  Same geometry as components/kundli-chart.tsx: a 320 box inset to 10..310,
//  Lagna fixed at the top diamond, signs rotating anticlockwise, text at the
//  true centroid of each house. Drawn with pdf-lib lines so it stays sharp
//  at any zoom and prints cleanly.
// ============================================================================

import type { RGB } from "pdf-lib";
import { COLOR, type ReportDoc } from "./pdf-kit";

/** `abbr` is the label drawn (an abbreviation, or a full name in the Complete report); `color` overrides ink. */
export interface ChartPlacement { abbr: string; sign: number; retro?: boolean; combust?: boolean; color?: RGB }

/** Optional overrides: the label of house 1 (default "La") and its colour. */
export interface ChartOptions { ascLabel?: string; ascColor?: RGB; numColor?: RGB }

const HOUSE_POS: [number, number][] = [
  [160, 85], [85, 35], [35, 85], [85, 160], [35, 235], [85, 285],
  [160, 235], [235, 285], [285, 235], [235, 160], [285, 85], [235, 35],
];

/** Draw a chart whose top-left corner is (x, y) on the page, `size` wide. */
export function drawNorthChart(d: ReportDoc, x: number, y: number, size: number, lagnaIndex: number, placements: ChartPlacement[], opts: ChartOptions = {}): void {
  const s = size / 320;
  const P = (u: number, v: number): [number, number] => [x + u * s, y + v * s];
  const ln = (a: [number, number], b: [number, number], w = 0.8) => d.line(a[0], a[1], b[0], b[1], COLOR.ink, w);

  d.rect(x + 10 * s, y + 10 * s, 300 * s, 300 * s, { fill: COLOR.white, stroke: COLOR.ink, sw: 1.2 });
  ln(P(10, 10), P(310, 310));
  ln(P(310, 10), P(10, 310));
  ln(P(160, 10), P(310, 160));
  ln(P(310, 160), P(160, 310));
  ln(P(160, 310), P(10, 160));
  ln(P(10, 160), P(160, 10));

  const fs = Math.max(7.5, 12.5 * s);   // planet labels
  const ns = Math.max(6.2, 9.5 * s);    // rashi numbers
  const rowH = fs * 1.18;

  HOUSE_POS.forEach(([cx, cy], i) => {
    const house = i + 1;
    const sign = (lagnaIndex + house - 1) % 12;
    const here = placements.filter((p) => p.sign === sign);
    // Five or more in one house (common in D9) go into two columns so the
    // stack stays inside the triangle.
    const cols = here.length > 4 ? 2 : 1;
    const rows = Math.ceil(here.length / cols);
    const [px, py] = P(cx, cy);
    const blockH = (rows - 1) * rowH;
    const firstBase = py - blockH / 2 + fs * 0.35 + (rows ? ns * 0.45 : 0);

    const numY = rows ? firstBase - fs * 0.95 - ns * 0.2 : py + ns * 0.35;
    d.text(house === 1 ? `${sign + 1} ${opts.ascLabel ?? "La"}` : `${sign + 1}`, px, numY, { size: ns, color: house === 1 ? opts.ascColor ?? COLOR.bhagwa : opts.numColor ?? COLOR.muted, align: "center" });

    // full names need wider columns than two-letter labels
    const colW = Math.max(fs * 2.3, ...here.map((p) => d.measure(p.abbr, fs, true) + fs * 0.5));
    here.forEach((p, j) => {
      const r = Math.floor(j / cols), c = j % cols;
      const cxp = cols === 1 ? px : px + (c === 0 ? -colW / 2 : colW / 2);
      const by = firstBase + r * rowH;
      const label = p.abbr;
      const w = d.measure(label, fs, true);
      const sup = p.retro ? d.measure("R", fs * 0.62) : 0;
      const x0 = cxp - (w + sup) / 2;
      d.text(label, x0, by, { size: fs, bold: true, color: p.color ?? (p.combust ? COLOR.muted : COLOR.ink) });
      if (p.retro) d.text("R", x0 + w + 0.6, by - fs * 0.38, { size: fs * 0.62, color: COLOR.avoid });
    });
  });
}
