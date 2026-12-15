// The full horoscope report: one self-contained, printable HTML page carrying
// both charts and every table, in the reader's language. Shared through the
// phone's share sheet where it can carry a file, otherwise downloaded.

import type { GrahaId } from "./planet3d";
import { H, LINES, centroid, houseOf, signOfHouse } from "./chart-geometry";
import { GRAHA_IDS, PLANET, PLANET_COLOR, SIGN, type Lang } from "./astro-text";
import { T, nakName, strengthName, yogaName } from "./kundli-text";

export type ReportInput = {
  lang: Lang;
  name: string;
  dob: string | null;
  tob: string | null;
  place: string | null;
  lagna: number;
  navLagna: number;
  moonSign: number;
  moonNak: string;
  ayanamsa: number;
  precision: string;
  approximate: boolean;
  planets: { id: GrahaId; d1: number; d9: number; house: number; nak: string; dignity: string; retro: boolean; combust: boolean; vargottama: boolean }[];
  periods: { lord: GrahaId; from: string; to: string }[];
  karakas: { label: string; value: string }[];
  sav: number[];
  yogas: string[];
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function chartSvg(r: ReportInput, mode: "d1" | "d9"): string {
  const lagna = mode === "d1" ? r.lagna : r.navLagna;
  let out = `<svg viewBox="-4 -4 308 308" width="300" height="300" xmlns="http://www.w3.org/2000/svg">`;
  out += LINES.map(([d]) => `<path d="${d}" fill="none" stroke="#1C1C1E" stroke-width="1"/>`).join("");
  for (let h = 1; h <= 12; h++) {
    const [cx, cy] = centroid(H[h]);
    const inHouse = r.planets.filter((p) => houseOf(mode === "d1" ? p.d1 : p.d9, lagna) === h);
    out += `<text x="${cx}" y="${cy - 10 - (inHouse.length - 1) * 6}" font-size="9" text-anchor="middle" fill="#1C1C1E">${signOfHouse(h, lagna) + 1}</text>`;
    inHouse.forEach((p, i) => {
      out += `<text x="${cx}" y="${cy + 4 + i * 12 - (inHouse.length - 1) * 6}" font-size="10" font-weight="600" text-anchor="middle" fill="${PLANET_COLOR[p.id]}">${esc(PLANET[r.lang][p.id])}${p.retro ? "<tspan font-size='7' fill='#1C1C1E'> R</tspan>" : ""}</text>`;
    });
  }
  return out + "</svg>";
}

export function buildReport(r: ReportInput): string {
  const L = T[r.lang];
  const S = SIGN[r.lang];
  const P = PLANET[r.lang];
  const R = L.report;
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const head = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;
  const ordered = GRAHA_IDS.map((id) => r.planets.find((p) => p.id === id)).filter(Boolean) as ReportInput["planets"];
  const born = [r.dob, r.tob].filter(Boolean).join(", ");

  return `<!DOCTYPE html><html lang="${r.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(R.title)}</title>
<style>
body{margin:0;padding:28px 22px 48px;font-family:Poppins,Mukta,system-ui,sans-serif;color:#1C1C1E;background:#fff;max-width:720px;margin:auto}
h1{font-size:26px;font-weight:600;margin:0}h2{font-size:19px;font-weight:600;margin:36px 0 12px}
.meta{margin-top:8px;font-size:14px;line-height:1.6}
.ids{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}
.ids div{background:#FBF8F4;border-radius:14px;padding:12px}.ids span{display:block;font-size:12px}.ids b{font-size:17px}
.charts{display:grid;grid-template-columns:1fr 1fr;gap:16px}.charts figure{margin:0;text-align:center}.charts svg{width:100%;height:auto}
figcaption{margin-top:8px;font-weight:500}
table{width:100%;border-collapse:collapse;font-size:13.5px}th,td{text-align:left;padding:9px 8px;border-bottom:1px solid #EFE6DA}th{font-weight:600}
.chips span{display:inline-block;margin:0 8px 8px 0;padding:7px 12px;border-radius:999px;background:#FFF1E3}
.foot{margin-top:36px;font-size:12px}
@media print{body{padding:0}}
</style></head><body>
<h1>${esc(R.title)}</h1>
<div class="meta">${esc(R.for(r.name))}${born ? `<br>${esc(R.born)}: ${esc(born)}` : ""}${r.place ? `<br>${esc(R.place)}: ${esc(r.place)}` : ""}</div>
<div class="ids">
<div><span>${esc(L.lagna)}</span><b>${esc(S[r.lagna])}</b></div>
<div><span>${esc(L.rashi)}</span><b>${esc(S[r.moonSign])}</b></div>
<div><span>${esc(L.nakshatra)}</span><b>${esc(nakName(r.moonNak, r.lang))}</b></div>
</div>
<div class="charts" style="margin-top:28px">
<figure>${chartSvg(r, "d1")}<figcaption>${esc(L.d1)}</figcaption></figure>
<figure>${chartSvg(r, "d9")}<figcaption>${esc(L.d9)}</figcaption></figure>
</div>
${r.approximate ? `<p class="meta">${esc(L.approx.trim())}</p>` : ""}
<h2>${esc(R.planets)}</h2>
<table>${head([R.planet, L.sign, L.house, L.nakshatra, L.strength, R.notes].map(esc))}
${ordered.map((p) => row([
    `<b style="color:${PLANET_COLOR[p.id]}">${esc(P[p.id])}</b>`,
    esc(S[p.d1]), String(p.house), esc(nakName(p.nak, r.lang)), esc(strengthName(p.dignity, r.lang)),
    esc([p.retro && L.retro, p.combust && L.combust, p.vargottama && L.vargottama].filter(Boolean).join(", ")),
  ])).join("")}</table>
<h2>${esc(R.period)}</h2>
<table>${head([R.planet, R.from, R.until].map(esc))}
${r.periods.map((m) => row([esc(P[m.lord] ?? m.lord), esc(m.from), esc(m.to)])).join("")}</table>
<h2>${esc(L.karaka)}</h2>
<table>${r.karakas.map((k) => row([esc(k.label), `<b>${esc(k.value)}</b>`])).join("")}</table>
<h2>${esc(L.bysign)}</h2>
<table>${r.sav.map((v, i) => row([esc(S[i]), `${v} ${esc(L.pts)}`, esc(L.st(v))])).join("")}</table>
${r.yogas.length ? `<h2>${esc(L.yogas)}</h2><div class="chips">${r.yogas.map((y) => `<span>${esc(yogaName(y, r.lang))}</span>`).join("")}</div>` : ""}
<p class="foot">${esc(R.method(r.ayanamsa, r.precision))}</p>
</body></html>`;
}

/** Hand the report to the share sheet (as a file) or download it. */
export async function deliverReport(html: string, filename: string, title: string): Promise<boolean> {
  // In the app: save the report to the phone's cache, then open the share sheet with it.
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
      const { Share } = await import("@capacitor/share");
      const saved = await Filesystem.writeFile({ path: filename, data: html, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title, files: [saved.uri], dialogTitle: title });
      return true;
    }
  } catch (e) {
    const msg = String((e as Error)?.message ?? "").toLowerCase();
    if (msg.includes("cancel")) return false;
  }
  const blob = new Blob([html], { type: "text/html" });
  try {
    const file = new File([blob], filename, { type: "text/html" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title });
      return true;
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return false;
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
