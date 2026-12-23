// ============================================================================
//  DIVASYA · Reports — a small A4 layout kit on pdf-lib
//  pdf-lib is pure JS (no native addon, no browser), so it runs in a Node
//  route on Vercel with no bundler exceptions. Coordinates here are top-down
//  (y grows down the page) and converted once, so layout code reads like CSS.
//  The font is Noto Sans (OFL, assets/fonts), subset into each file.
// ============================================================================

import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";

const hex = (h: string): RGB => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

export const COLOR = {
  bhagwa: hex("#F26B0F"),
  bhagwaLight: hex("#F9C49B"),
  ink: hex("#171613"),
  inkDim: hex("#3A3833"),
  muted: hex("#6A6760"),
  tint: hex("#FFF1E3"),
  tintDeep: hex("#FFE7D0"),
  line: hex("#E4DED6"),
  lineStrong: hex("#CFC7BC"),
  white: rgb(1, 1, 1),
  good: hex("#5F8657"),
  avoid: hex("#B4564B"),
};

export const A4 = { w: 595.28, h: 841.89 };
export const MARGIN = 48;
const FOOTER_H = 58;

interface Assets { regular: Uint8Array; bold: Uint8Array; logo: Uint8Array }
let assets: Promise<Assets> | null = null;

// Read once per server instance. The files are shipped with the report
// functions by outputFileTracingIncludes in next.config.ts; the ignore marker
// keeps the build from tracing the whole project through process.cwd().
function loadAssets(): Promise<Assets> {
  if (!assets) {
    const at = (rel: string) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), rel));
    assets = Promise.all([
      at("assets/fonts/NotoSans-Regular.ttf"),
      at("assets/fonts/NotoSans-Bold.ttf"),
      at("public/brand/divasya-wordmark-ink.png"),
    ]).then(([regular, bold, logo]) => ({ regular, bold, logo }));
    assets.catch(() => { assets = null; });
  }
  return assets;
}

export interface TextOpts {
  size?: number;
  bold?: boolean;
  color?: RGB;
  align?: "left" | "center" | "right";
}

export interface Col { label: string; w: number; align?: "left" | "right" | "center" }
export type Cell = string | { text: string; bold?: boolean; color?: RGB };

export class ReportDoc {
  pdf!: PDFDocument;
  regular!: PDFFont;
  bold!: PDFFont;
  logo!: PDFImage;
  page!: PDFPage;
  pages: PDFPage[] = [];
  /** top-down cursor on the current page */
  y = 0;
  readonly left = MARGIN;
  readonly right = A4.w - MARGIN;
  readonly width = A4.w - MARGIN * 2;
  readonly bottom = A4.h - FOOTER_H;
  /** shown on pages after the first; settable once names are known to be drawable */
  runningTitle: string;
  private glyphs = new Map<PDFFont, Set<number>>();

  private constructor(runningTitle: string) { this.runningTitle = runningTitle; }

  static async create(meta: { title: string; subject: string; runningTitle: string }): Promise<ReportDoc> {
    const a = await loadAssets();
    const d = new ReportDoc(meta.runningTitle);
    d.pdf = await PDFDocument.create();
    d.pdf.registerFontkit(fontkit);
    d.regular = await d.pdf.embedFont(a.regular, { subset: true });
    d.bold = await d.pdf.embedFont(a.bold, { subset: true });
    d.logo = await d.pdf.embedPng(a.logo);
    d.pdf.setTitle(meta.title);
    d.pdf.setSubject(meta.subject);
    d.pdf.setAuthor("Divasya");
    d.pdf.setCreator("Divasya");
    d.pdf.setProducer("Divasya");
    return d;
  }

  // ── pages ────────────────────────────────────────────────────────────────

  /** A new page; pages after the first carry a slim running header. */
  addPage(): void {
    this.page = this.pdf.addPage([A4.w, A4.h]);
    this.pages.push(this.page);
    if (this.pages.length === 1) { this.y = MARGIN; return; }
    const h = 15;
    this.image(this.logo, this.left, 30, (h * this.logo.width) / this.logo.height, h);
    this.text(this.runningTitle, this.right, 42, { size: 8.5, color: COLOR.muted, align: "right" });
    this.line(this.left, 56, this.right, 56, COLOR.line, 0.6);
    this.y = 80;
  }

  /** Room for h points, or a new page. */
  ensure(h: number): void {
    if (this.y + h > this.bottom) this.addPage();
  }

  // ── text ─────────────────────────────────────────────────────────────────

  font(bold?: boolean): PDFFont { return bold ? this.bold : this.regular; }

  /** Drop characters the font has no glyph for (a Devanagari name would
   *  otherwise print as empty boxes); collapse whitespace. */
  clean(s: string, bold?: boolean): string {
    const f = this.font(bold);
    let set = this.glyphs.get(f);
    if (!set) { set = new Set(f.getCharacterSet()); this.glyphs.set(f, set); }
    let out = "";
    for (const ch of s.replace(/\s+/g, " ")) if (set.has(ch.codePointAt(0)!)) out += ch;
    return out.replace(/ {2,}/g, " ").trim();
  }

  /** A person's name as it can be drawn, or the fallback when nothing of it can. */
  drawableName(name: string, fallback: string): string {
    return this.clean(name, true) || fallback;
  }

  measure(s: string, size: number, bold?: boolean): number {
    return this.font(bold).widthOfTextAtSize(this.clean(s, bold), size);
  }

  /** y is the baseline, top-down. Returns the drawn width. */
  text(s: string, x: number, y: number, o: TextOpts = {}): number {
    const size = o.size ?? 9.5;
    const t = this.clean(s, o.bold);
    if (!t) return 0;
    const font = this.font(o.bold);
    const w = font.widthOfTextAtSize(t, size);
    const dx = o.align === "right" ? -w : o.align === "center" ? -w / 2 : 0;
    this.page.drawText(t, { x: x + dx, y: A4.h - y, size, font, color: o.color ?? COLOR.ink });
    return w;
  }

  wrap(s: string, width: number, size: number, bold?: boolean): string[] {
    const font = this.font(bold);
    const lines: string[] = [];
    for (const para of this.clean(s, bold).split("\n")) {
      let cur = "";
      for (const word of para.split(" ")) {
        const next = cur ? `${cur} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= width || !cur) cur = next;
        else { lines.push(cur); cur = word; }
      }
      if (cur) lines.push(cur);
    }
    return lines;
  }

  /** A wrapped paragraph at the cursor; breaks pages between lines. */
  para(s: string, o: TextOpts & { x?: number; width?: number; leading?: number; after?: number } = {}): void {
    const size = o.size ?? 9.5;
    const lead = o.leading ?? size * 1.5;
    const x = o.x ?? this.left;
    for (const line of this.wrap(s, o.width ?? this.right - x, size, o.bold)) {
      this.ensure(lead);
      this.text(line, x, this.y + size, { ...o, size });
      this.y += lead;
    }
    this.y += o.after ?? 6;
  }

  /** Section heading: a short bhagwa rule and the title. */
  heading(s: string, o: { keepWith?: number; sub?: string } = {}): void {
    this.ensure(44 + (o.keepWith ?? 60));
    this.y += 10;
    this.rect(this.left, this.y, 18, 2.2, { fill: COLOR.bhagwa });
    this.text(s, this.left, this.y + 19, { size: 13.5, bold: true });
    this.y += 26;
    if (o.sub) this.para(o.sub, { size: 8.5, color: COLOR.muted, after: 4 });
    this.y += 4;
  }

  // ── shapes ───────────────────────────────────────────────────────────────

  rect(x: number, y: number, w: number, h: number, o: { fill?: RGB; stroke?: RGB; sw?: number; r?: number } = {}): void {
    const r = Math.min(o.r ?? 0, w / 2, h / 2);
    if (!r) {
      this.page.drawRectangle({
        x, y: A4.h - y - h, width: w, height: h,
        color: o.fill, borderColor: o.stroke, borderWidth: o.stroke ? o.sw ?? 0.8 : 0,
      });
      return;
    }
    const p = `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`;
    this.page.drawSvgPath(p, { x, y: A4.h - y, color: o.fill, borderColor: o.stroke, borderWidth: o.stroke ? o.sw ?? 0.8 : 0 });
  }

  line(x1: number, y1: number, x2: number, y2: number, color: RGB = COLOR.line, thickness = 0.6, dash?: number[]): void {
    this.page.drawLine({ start: { x: x1, y: A4.h - y1 }, end: { x: x2, y: A4.h - y2 }, color, thickness, dashArray: dash });
  }

  image(img: PDFImage, x: number, y: number, w: number, h: number): void {
    this.page.drawImage(img, { x, y: A4.h - y - h, width: w, height: h });
  }

  // ── table ────────────────────────────────────────────────────────────────

  /**
   * A bordered table in the app's style: tinted header, hairline rows. Cells
   * wrap; a row never splits, and the header repeats after a page break.
   */
  table(cols: Col[], rows: Cell[][], o: { size?: number; highlight?: (i: number) => boolean; headFill?: RGB; border?: RGB } = {}): void {
    const size = o.size ?? 8.8;
    const padX = 7, padY = 4.6, lead = size * 1.36;
    const total = cols.reduce((a, c) => a + c.w, 0);
    const scale = this.width / total;
    const ws = cols.map((c) => c.w * scale);
    const xs = ws.map((_, i) => this.left + ws.slice(0, i).reduce((a, b) => a + b, 0));
    const headH = size + padY * 2 + 1;

    let segTop = this.y;
    const header = () => {
      segTop = this.y;
      this.rect(this.left, this.y, this.width, headH, { fill: o.headFill ?? COLOR.tint });
      cols.forEach((c, i) => {
        const x = c.align === "right" ? xs[i] + ws[i] - padX : c.align === "center" ? xs[i] + ws[i] / 2 : xs[i] + padX;
        this.text(c.label, x, this.y + padY + size - 0.5, { size: size - 0.3, bold: true, align: c.align });
      });
      this.y += headH;
    };
    const closeSegment = () => this.rect(this.left, segTop, this.width, this.y - segTop, { stroke: o.border ?? COLOR.lineStrong, sw: 0.7, r: 4 });

    this.ensure(headH + lead + padY * 2);
    header();
    rows.forEach((row, ri) => {
      const cells = row.map((c) => (typeof c === "string" ? { text: c } : c));
      const lines = cells.map((c, i) => this.wrap(c.text, ws[i] - padX * 2, size, c.bold));
      const h = Math.max(1, ...lines.map((l) => l.length)) * lead + padY * 2 - (lead - size) + 2;
      if (this.y + h > this.bottom) {
        closeSegment();
        this.addPage();
        header();
      }
      if (o.highlight?.(ri)) this.rect(this.left + 0.4, this.y, this.width - 0.8, h, { fill: COLOR.tintDeep });
      this.line(this.left, this.y, this.right, this.y, COLOR.line, 0.5);
      cells.forEach((c, i) => {
        const x = cols[i].align === "right" ? xs[i] + ws[i] - padX : cols[i].align === "center" ? xs[i] + ws[i] / 2 : xs[i] + padX;
        lines[i].forEach((ln, li) =>
          this.text(ln, x, this.y + padY + size + li * lead, { size, bold: c.bold, color: c.color ?? COLOR.ink, align: cols[i].align }));
      });
      this.y += h;
    });
    closeSegment();
    this.y += 10;
  }

  /** Small label over a value, used in summary cards. */
  card(x: number, y: number, w: number, h: number, label: string, value: string, sub?: string): void {
    this.rect(x, y, w, h, { fill: COLOR.tint, r: 5 });
    this.text(label, x + 10, y + 16, { size: 8, color: COLOR.muted });
    this.text(value, x + 10, y + 32, { size: this.fit(value, w - 20, 11.5, 8, true), bold: true });
    if (sub) this.text(sub, x + 10, y + 45, { size: this.fit(sub, w - 20, 7.8, 6.4), color: COLOR.muted });
  }

  /** The largest size, from max down to min, at which s fits in width. */
  fit(s: string, width: number, max: number, min: number, bold?: boolean): number {
    let size = max;
    while (size > min && this.measure(s, size, bold) > width) size -= 0.25;
    return size;
  }

  // ── finish ───────────────────────────────────────────────────────────────

  /** Footer and page numbers on every page, then the bytes. */
  async finish(credit: string, generated: string): Promise<Uint8Array> {
    const n = this.pages.length;
    this.pages.forEach((p, i) => {
      this.page = p;
      const top = A4.h - 40;
      this.line(this.left, top, this.right, top, COLOR.line, 0.6);
      this.text(credit, this.left, top + 13, { size: 7.4, color: COLOR.muted });
      this.text(generated, this.left, top + 24, { size: 7.4, color: COLOR.muted });
      this.text(`Page ${i + 1} of ${n}`, this.right, top + 13, { size: 7.4, color: COLOR.muted, align: "right" });
      this.text("divasya.life", this.right, top + 24, { size: 7.4, color: COLOR.bhagwa, align: "right" });
    });
    return this.pdf.save();
  }
}

// ── shared bits for both reports ───────────────────────────────────────────

export function ephemerisCredit(precision: string): string {
  if (precision === "swisseph") return "Computed with the Swiss Ephemeris (NASA JPL DE441 data), Lahiri ayanamsa";
  if (precision === "moshier") return "Computed with the Swiss Ephemeris (Moshier analytical model), Lahiri ayanamsa";
  return "Computed with Astronomy Engine (VSOP87), Lahiri ayanamsa";
}

export function longDate(d: Date, tz = "Asia/Kolkata"): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: tz });
}

/** "1995-08-14" as "14 August 1995", without a time-zone shift. */
export function birthDate(dob: string): string {
  const [y, m, d] = dob.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The page-one band: tint field, wordmark, report kind and date. */
export function coverBand(d: ReportDoc, kind: string, generated: string): void {
  d.rect(0, 0, A4.w, 112, { fill: COLOR.tint });
  const h = 38;
  d.image(d.logo, d.left, 38, (h * d.logo.width) / d.logo.height, h);
  d.text(kind, d.right, 56, { size: 11, bold: true, color: COLOR.bhagwa, align: "right" });
  d.text(generated, d.right, 71, { size: 8.5, color: COLOR.muted, align: "right" });
  d.y = 146;
}
