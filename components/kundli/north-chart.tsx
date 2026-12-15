"use client";

// The North Indian chart: black ink lines that draw themselves in, sign
// numbers in each house's inner corner, and full planet names in each
// planet's own colour, placed by measurement so nothing ever crosses a line.

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import s from "./kundli.module.css";
import type { GrahaId } from "./planet3d";
import { H, LINES, centroid, houseOf, numPos, rectOk, signOfHouse, slots } from "./chart-geometry";

export type ChartItem = { id: GrahaId; sign: number; retro: boolean; name: string; color: string };

type Props = {
  items: ChartItem[];
  lagna: number;
  ascLabel: string;
  sel: GrahaId | null;
  litHouse: number | null;
  shown: number;           // how many planets have popped in so far
  draw: boolean;
  onPlanet: (id: GrahaId) => void;
  onHouse: (h: number) => void;
};

export function NorthChart({ items, lagna, ascLabel, sel, litHouse, shown, draw, onPlanet, onHouse }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const els = useRef<Partial<Record<GrahaId, HTMLButtonElement | null>>>({});
  const layoutKey = items.map((p) => `${p.id}:${p.sign}:${p.name}`).join("|") + "@" + lagna;

  // Labels are rectangles at their real measured size (in chart units). A name
  // that cannot fit a narrow house steps down a size, then one more.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const place = () => {
      const unitsPerPx = 300 / (svg.clientWidth || 300); // layout size: a flip (rotate) never changes it
      const el = (id: GrahaId) => els.current[id];
      const labelW = (id: GrahaId) => ((el(id)?.offsetWidth || 40) * unitsPerPx);
      const ch = Math.max(15, ...items.map((p) => (el(p.id)?.offsetHeight || 0) * unitsPerPx)) + 1;
      const groups: Record<number, ChartItem[]> = {};
      items.forEach((p) => (groups[houseOf(p.sign, lagna)] ||= []).push(p));
      for (const hk in groups) {
        const h = +hk, g = groups[h];
        g.forEach((p) => { const e = el(p.id); if (e) delete e.dataset.fit; });
        let sl = slots(h, g.map((p) => labelW(p.id)), ch);
        const fits = (pos: [number, number][]) => pos.every(([x, y], i) => rectOk(x, y, labelW(g[i].id), ch, h));
        for (const fit of ["tight", "tighter"]) {
          if (fits(sl)) break;
          g.forEach((p) => { const e = el(p.id); if (e) e.dataset.fit = fit; });
          sl = slots(h, g.map((p) => labelW(p.id)), ch);
        }
        g.forEach((p, i) => {
          const e = el(p.id);
          if (!e) return;
          const [x, y] = sl[i];
          e.style.left = `${(x / 300) * 100}%`;
          e.style.top = `${(y / 300) * 100}%`;
        });
      }
    };
    place();
    // fonts arriving or the screen resizing change the measured widths
    let w = svg.clientWidth;
    const ro = new ResizeObserver(() => { if (svg.clientWidth !== w) { w = svg.clientWidth; place(); } });
    ro.observe(svg);
    if (document.fonts?.ready) document.fonts.ready.then(() => { if (svg.isConnected) place(); });
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  return (
    <>
      <svg ref={svgRef} viewBox="0 0 300 300">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <polygon
            key={h}
            points={H[h].map((p) => p.join(",")).join(" ")}
            className={`${s.house} ${litHouse === h ? s.houseOn : ""}`}
            onClick={() => onHouse(h)}
          />
        ))}
        {LINES.map(([d, len], i) => (
          <path
            key={d}
            d={d}
            className={s.line}
            style={draw ? { strokeDasharray: len, strokeDashoffset: len, animationDelay: `${i * 0.12}s` } : undefined}
          />
        ))}
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
          const [x, y] = numPos(h);
          return <text key={h} x={x} y={y + 3.5} className={s.num}>{signOfHouse(h, lagna) + 1}</text>;
        })}
        <text x={150} y={22} className={s.asc}>{ascLabel}</text>
      </svg>
      <div className={s.planets}>
        {items.map((p, i) => {
          const [cx, cy] = centroid(H[houseOf(p.sign, lagna)]);
          return (
            <button
              key={p.id}
              ref={(e) => { els.current[p.id] = e; }}
              className={`${s.pl} ${i < shown ? s.plIn : ""} ${sel === p.id ? s.plSel : ""}`}
              // a first-paint position until measurement places it
              style={{ "--c": p.color, left: `${(cx / 300) * 100}%`, top: `${(cy / 300) * 100}%` } as CSSProperties}
              onClick={(e) => { e.stopPropagation(); onPlanet(p.id); }}
              aria-label={p.name}
            >
              <b>{p.name}</b>{p.retro && <sup aria-label="moving backward">↺</sup>}
            </button>
          );
        })}
      </div>
    </>
  );
}
