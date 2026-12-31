"use client";

// The art at the centre of a moment, each with an entrance of its own, like the
// ritual it stands for: painted art springs in and settles, a diya's flame
// catches, the last beads of a mala light round to the guru bead, a lotus opens
// petal by petal, a temple bell sways over the date of a puja. Behind each, a
// thin kolam drawn in one line. Timings follow components/feel/moment.tsx.
/* eslint-disable @next/next/no-img-element */
import { useLayoutEffect, useRef } from "react";
import { feel, type MomentHero } from "@/lib/feel";
import { haptic } from "@/lib/haptics";
import { play, reduced } from "@/lib/motion";
import s from "./moment.module.css";

const ART_AT = 160;

export function Hero({ hero }: { hero: MomentHero }) {
  switch (hero.kind) {
    case "art": return <ArtHero src={hero.src} />;
    case "diya": return <DiyaHero />;
    case "mala": return <MalaHero src={hero.src} />;
    case "lotus": return <LotusHero />;
    case "tick": return <TickHero />;
    case "leaf": return <LeafHero day={hero.day} month={hero.month} />;
  }
}

/** Spring in from a little below, turned a few degrees, and settle. */
function settle(el: Element | null, at = ART_AT, turn = -6) {
  if (!el || reduced()) return;
  play(el, [
    { opacity: 0, transform: `translateY(24px) scale(.78) rotate(${turn}deg)` },
    { opacity: 1, transform: "translateY(0) scale(1) rotate(0deg)" },
  ], { at, spring: [0.62, 0.62] });
}

function ArtHero({ src }: { src: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => { settle(ref.current); }, []);
  return <img ref={ref} className={s.art} src={src} alt="" draggable={false} />;
}

// ---- the diya: the bowl rises, then the flame catches ------------------------------

function DiyaHero() {
  const body = useRef<HTMLImageElement>(null);
  const flame = useRef<HTMLDivElement>(null);
  const flameImg = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    if (reduced()) return;
    const CATCH = 780;
    if (body.current) play(body.current, [{ opacity: 0, transform: "translateY(26px) scale(.94)" }, { opacity: 1, transform: "none" }], { at: ART_AT, spring: [0.6, 0.86] });
    if (flame.current) play(flame.current, [{ opacity: 0, transform: "scale(.18, .04)" }, { opacity: 1, transform: "scale(1, 1)" }], { at: CATCH, spring: [0.42, 0.55] });
    // the catch: a soft whoosh and a firmer tap than the other moments
    const t = window.setTimeout(() => { feel("diyaLit", { haptic: false }); haptic("heavy"); }, CATCH);
    // a living flame: slow, uneven, never mechanical
    if (flameImg.current) play(flameImg.current, [
      { transform: "scaleY(1) skewX(0deg)" }, { transform: "scaleY(1.06) skewX(-1.4deg)", offset: 0.3 },
      { transform: "scaleY(.96) skewX(.9deg)", offset: 0.55 }, { transform: "scaleY(1.03) skewX(-.5deg)", offset: 0.8 },
      { transform: "scaleY(1) skewX(0deg)" }], { at: CATCH + 500, dur: 1700, ease: "ease-in-out", loop: true });
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className={s.diya}>
      <img ref={body} className={s.diyaBody} src="/opening/diya-body.png" alt="" />
      <div ref={flame} className={s.flame}><img ref={flameImg} src="/opening/diya-flame.png" alt="" /></div>
    </div>
  );
}

// ---- the mala: 108 beads, the last quarter lights round to the guru bead -------------

const BEADS = Array.from({ length: 108 }, (_, i) => {
  const a = -Math.PI / 2 + ((i + 1) / 109) * Math.PI * 2;
  return { x: 100 + Math.cos(a) * 88, y: 100 + Math.sin(a) * 88 };
});
const LIT_BEFORE = 81;

function MalaHero({ src }: { src: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const art = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    settle(art.current, ART_AT + 60, -4);
    if (reduced()) return;
    const beads = svg.current?.querySelectorAll<SVGCircleElement>("[data-late]") ?? [];
    const timers: number[] = [];
    beads.forEach((b, i) => {
      play(b, [{ opacity: 0.22, transform: "scale(1)" }, { opacity: 1, transform: "scale(1.5)", offset: 0.4 }, { opacity: 1, transform: "scale(1)" }], { at: 320 + i * 16, dur: 260, ease: "out" });
      if (i % 9 === 8) timers.push(window.setTimeout(() => haptic("selection"), 320 + i * 16));
    });
    const guru = svg.current?.querySelector("[data-guru]");
    if (guru) play(guru, [{ transform: "scale(1)" }, { transform: "scale(1.6)", offset: 0.35 }, { transform: "scale(1)" }], { at: 320 + beads.length * 16, dur: 520, ease: "out" });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  return (
    <div className={s.mala}>
      <svg ref={svg} viewBox="0 0 200 200" aria-hidden>
        {BEADS.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={2.5} className={s.bead}
            style={{ transformOrigin: `${b.x}px ${b.y}px`, opacity: i < LIT_BEFORE || reduced() ? 1 : 0.22 }}
            {...(i >= LIT_BEFORE ? { "data-late": "" } : {})} />
        ))}
        <circle data-guru cx={100} cy={12} r={5} className={s.guru} style={{ transformOrigin: "100px 12px" }} />
      </svg>
      <img ref={art} src={src} alt="" />
    </div>
  );
}

// ---- the lotus: opens petal by petal -------------------------------------------------

// angle, fill, size; drawn back row first, then forwards, so the front petal sits on top
const PETALS: [number, string, number][] = [
  [-96, "#F8C9D4", 0.72], [96, "#F8C9D4", 0.72],
  [-66, "#F5B2C3", 0.92], [66, "#F5B2C3", 0.92],
  [-38, "#F39BB2", 1], [38, "#F39BB2", 1],
  [-14, "#EF86A2", 1.04], [14, "#EF86A2", 1.04],
  [0, "#EA7095", 1.06],
];
// the order they open: the centre first, the outer petals last
const OPEN_ORDER = [8, 6, 7, 4, 5, 2, 3, 0, 1];
const PETAL_D = "M100 150 C80 122 82 86 100 56 C118 86 120 122 100 150 Z";

function LotusHero() {
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (reduced()) return;
    const gs = svg.current?.querySelectorAll<SVGGElement>("[data-petal]") ?? [];
    const timers: number[] = [];
    OPEN_ORDER.forEach((idx, k) => {
      const g = gs[idx];
      if (!g) return;
      const [a, , sz] = PETALS[idx];
      const at = 220 + k * 105;
      play(g, [
        { opacity: 0, transform: `rotate(${a * 0.15}deg) scale(${sz * 0.2})` },
        { opacity: 1, transform: `rotate(${a}deg) scale(${sz})` },
      ], { at, spring: [0.55, 0.7] });
      if (k % 2 === 0) timers.push(window.setTimeout(() => haptic("selection"), at + 80));
    });
    const pad = svg.current?.querySelector("[data-pad]");
    if (pad) play(pad, [{ opacity: 0, transform: "scaleX(.4)" }, { opacity: 1, transform: "scaleX(1)" }], { at: 140, spring: [0.6, 0.9] });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  return (
    <svg ref={svg} className={s.lotus} viewBox="0 0 200 190" aria-hidden>
      <g data-pad style={{ transformOrigin: "100px 158px" }}>
        <path d="M30 158 Q100 176 170 158 Q100 170 30 158 Z" fill="#5E8C4A" />
        <path d="M44 166 Q100 180 156 166" fill="none" stroke="#3E6B33" strokeWidth="1" />
      </g>
      {PETALS.map(([a, fill, sz], i) => (
        <g key={i} data-petal style={{ transformOrigin: "100px 150px", transform: `rotate(${a}deg) scale(${sz})` }}>
          <path d={PETAL_D} fill={fill} stroke="#B9466A" strokeWidth="0.8" />
          <path d="M100 144 L100 70" stroke="#B9466A" strokeWidth="0.6" opacity=".45" fill="none" />
          <path d="M100 140 Q92 112 96 80 M100 140 Q108 112 104 80" stroke="#B9466A" strokeWidth="0.5" opacity=".3" fill="none" />
        </g>
      ))}
    </svg>
  );
}

// ---- the payment tick ----------------------------------------------------------------

function TickHero() {
  const disc = useRef<HTMLDivElement>(null);
  const tick = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    if (reduced()) return;
    if (disc.current) play(disc.current, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { at: ART_AT, spring: [0.5, 0.58] });
    if (tick.current) play(tick.current, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { at: ART_AT + 180, spring: [0.6, 0.9] });
  }, []);
  return (
    <div ref={disc} className={s.tick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path ref={tick} d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} strokeDasharray={1} strokeDashoffset={reduced() ? 0 : 1} />
      </svg>
    </div>
  );
}

// ---- the puja date: a calendar leaf and a temple bell ----------------------------------

function LeafHero({ day, month }: { day: string; month: string }) {
  const leaf = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    settle(leaf.current, ART_AT, -5);
    if (reduced() || !bell.current) return;
    play(bell.current, [{ opacity: 0, transform: "translateY(-30px)" }, { opacity: 1, transform: "none" }], { at: ART_AT + 120, spring: [0.6, 0.8] });
    // the bell is struck as the last beat rings: a sway that dies away
    play(bell.current, [
      { transform: "rotate(0deg)" }, { transform: "rotate(16deg)", offset: 0.14 }, { transform: "rotate(-12deg)", offset: 0.34 },
      { transform: "rotate(8deg)", offset: 0.54 }, { transform: "rotate(-4deg)", offset: 0.74 }, { transform: "rotate(0deg)" },
    ], { at: 1300, dur: 1900, ease: "ease-in-out", then: true });
  }, []);
  return (
    <div className={s.leafBox}>
      <div ref={leaf} className={s.leaf}>
        <div className={s.leafTop}><i /><i /></div>
        <b translate="no">{day}</b>
        <span>{month}</span>
      </div>
      <img ref={bell} className={s.bell} src="/mandir/bell.webp" alt="" />
    </div>
  );
}

// ---- the kolam: one thin line round the art -----------------------------------------

const KOLAM_LOOPS = (() => {
  const c = 150, r1 = 104, r2 = 134, n = 12, out: string[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 - Math.PI / 2, d = Math.PI / n;
    const p = (r: number, t: number) => `${(c + Math.cos(t) * r).toFixed(1)} ${(c + Math.sin(t) * r).toFixed(1)}`;
    out.push(`M${p(r1, a - d)} C${p(r2 + 6, a - d * 0.9)} ${p(r2 + 6, a + d * 0.9)} ${p(r1, a + d)}`);
  }
  return out.join(" ");
})();
const KOLAM_DOTS = Array.from({ length: 24 }, (_, k) => {
  const a = (k / 24) * Math.PI * 2 - Math.PI / 2;
  return { x: 150 + Math.cos(a) * 146, y: 150 + Math.sin(a) * 146, d: k * 28 };
});

export function Kolam() {
  return (
    <svg className={s.kolam} viewBox="0 0 300 300" aria-hidden>
      <circle cx="150" cy="150" r="98" pathLength={1} className={s.kLine} />
      <path d={KOLAM_LOOPS} pathLength={1} className={s.kLine} style={{ animationDelay: "320ms" }} />
      {KOLAM_DOTS.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="1.7" className={s.kDot} style={{ animationDelay: `${520 + p.d}ms` }} />)}
    </svg>
  );
}
