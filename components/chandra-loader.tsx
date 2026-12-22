"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { play, reduced } from "@/lib/motion";
import s from "./chandra-loader.module.css";

/**
 * Chandra: the cut between screens.
 *
 * A black sky fades over the old screen. The Kundli draws itself in silver and
 * settles back to faint, the ring of 27 nakshatras turns into place, and the
 * moon surfaces in the middle, cut to tonight's real phase. The ring lights,
 * one star per day, up to where the moon is in its month. Then the sky lifts
 * off the new screen. No text. Transform, opacity and stroke offset only.
 *
 * Design: design-preview/incoming/chandra-loader-v2.html
 */

/** When the new screen is swapped in behind the sky (the sky is opaque by now). */
export const PAGE_SWAP_MS = 260;
/** The shortest the sky stays up: long enough for the Kundli and the ring to land. */
export const PAGE_HOLD_MS = 900;

// ── the moon's month ─────────────────────────────────────────────────────
const SYNODIC_DAYS = 29.530588853;
// a known new moon: 6 January 2000, 18:14 UTC
const NEW_MOON_EPOCH = Date.UTC(2000, 0, 6, 18, 14);

/** Where the moon is in its month: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(date: Date = new Date()): number {
  const days = (date.getTime() - NEW_MOON_EPOCH) / 86_400_000;
  const t = (days % SYNODIC_DAYS) / SYNODIC_DAYS;
  return t < 0 ? t + 1 : t;
}

// the lit part: a half disc plus an elliptical terminator, in one path
const R = 52;
function phasePath(t: number): { d: string; waning: boolean } {
  const m = t < 0.5 ? t : 1 - t;
  const k = Math.cos(2 * Math.PI * m);
  const rx = Math.abs(k) * R;
  return {
    d: `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx.toFixed(2)} ${R} 0 0 ${k > 0 ? 0 : 1} 0 ${-R}Z`,
    waning: t >= 0.5,
  };
}

// ── the still sky: seeded, so it is the same sky every time ──────────────
type SkyStar = { left: string; top: string; big: boolean; o: number };
const SKY: SkyStar[] = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: SkyStar[] = [];
  for (let i = 0; i < 34; i++) {
    const left = (rnd() * 100).toFixed(2) + "%";
    const top = (rnd() * 100).toFixed(2) + "%";
    const big = rnd() < 0.15;
    const o = big ? 0.7 + rnd() * 0.2 : 0.22 + rnd() * 0.3;
    out.push({ left, top, big, o: +o.toFixed(2) });
  }
  return out;
})();

// ── the 27 nakshatras, from the top, clockwise ───────────────────────────
const NAK = 27;
const RING_R = 160;
const RING = Array.from({ length: NAK }, (_, i) => {
  const a = -Math.PI / 2 + (i / NAK) * Math.PI * 2;
  return { cx: +(200 + Math.cos(a) * RING_R).toFixed(2), cy: +(200 + Math.sin(a) * RING_R).toFixed(2) };
});

const KUNDLI = [
  "M112 112H288V288H112Z", // the outer square
  "M112 112L288 288", // the diagonals
  "M288 112L112 288",
  "M200 112L288 200L200 288L112 200Z", // the diamond
];

const MOON_SRC = "/chandra/moon.webp";

/** Warm the moon picture so the first cut never shows an empty disc. */
export function preloadChandra() {
  if (typeof window === "undefined") return;
  const img = new Image();
  img.decoding = "async";
  img.src = MOON_SRC;
}

export function ChandraLoader() {
  // read once per appearance: the sky shows tonight's moon
  const t = useMemo(() => moonPhase(), []);
  const { d, waning } = useMemo(() => phasePath(t), [t]);
  const day = Math.min(NAK - 1, Math.floor(t * NAK));

  const starsRef = useRef<HTMLDivElement>(null);
  const kundliRef = useRef<SVGGElement>(null);
  const ringInRef = useRef<SVGGElement>(null);
  const ringRef = useRef<SVGGElement>(null);
  const moonRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    const stars = starsRef.current, kundli = kundliRef.current, ringIn = ringInRef.current;
    const ring = ringRef.current, moon = moonRef.current;
    if (!stars || !kundli || !ringIn || !ring || !moon) return;
    const mine: Animation[] = [];
    const A = (...args: Parameters<typeof play>) => { const a = play(...args); mine.push(a); return a; };

    const still = reduced();
    const starEls = Array.from(stars.children) as HTMLElement[];
    starEls.forEach((el, i) =>
      A(el, [{ opacity: 0 }, { opacity: SKY[i].o }], still ? { dur: 200 } : { at: 60 + i * 6, dur: 500 }));

    if (!still) {
      // the Kundli: outer square, then both diagonals, then the diamond;
      // it lands a little brighter and settles back to faint
      const paths = Array.from(kundli.querySelectorAll("path"));
      A(kundli, [{ opacity: 0.6 }, { opacity: 0.6 }], { dur: 1 });
      [0, 1, 1, 2].forEach((beat, i) =>
        A(paths[i], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
          { at: 80 + beat * 100 + (i === 2 ? 30 : 0), dur: 560, ease: "ios" }));
      A(kundli, [{ opacity: 0.6 }, { opacity: 0.32 }], { then: true, at: 760, dur: 700, ease: "cubic-bezier(.4,0,.2,1)" });

      // the moon surfaces
      A(moon, [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "scale(1)" }], { at: 120, spring: [0.6, 0.92] });

      // the nakshatras settle into place, and the sky turns, slowly
      A(ringIn, [{ opacity: 0, transform: "rotate(-14deg) scale(1.04)" }, { opacity: 1, transform: "rotate(0deg) scale(1)" }],
        { at: 160, spring: [0.8, 0.95] });
      A(ring, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { at: 160, dur: 240000, ease: "linear", loop: true });

      // the month so far: one star per day, lit in turn up to tonight
      const lit = Array.from(ring.children).slice(0, day + 1);
      const step = 440 / Math.max(1, lit.length);
      lit.forEach((el, i) => A(el, [{ opacity: 0.3 }, { opacity: 1 }], { at: 220 + i * step, dur: 320, ease: "ios" }));
    }
    return () => mine.forEach((a) => a.cancel());
  }, [day]);

  return (
    <motion.div
      className={s.stage}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 0.61, 0.36, 1] }}
      role="status"
      aria-label="Loading"
    >
      <div ref={starsRef} className={s.stars} aria-hidden="true">
        {SKY.map((st, i) => (
          <i key={i} className={st.big ? s.big : undefined} style={{ left: st.left, top: st.top }} />
        ))}
      </div>

      <div className={s.orb} aria-hidden="true">
        <svg viewBox="0 0 400 400">
          <g ref={kundliRef} className={s.kundli}>
            {KUNDLI.map((p, i) => <path key={i} pathLength={1} d={p} />)}
          </g>

          <g ref={ringInRef} className={s.ringIn}>
            <g ref={ringRef} className={s.ring}>
              {RING.map((c, i) => (
                <circle
                  key={i}
                  cx={c.cx}
                  cy={c.cy}
                  r={1.7}
                  className={[i <= day ? s.lit : "", i === day ? s.now : ""].join(" ").trim() || undefined}
                />
              ))}
            </g>
          </g>

          <g ref={moonRef} className={s.moon}>
            {/* the unlit moon: a disc of night with a fine edge, so a new moon is still there */}
            <circle cx={200} cy={200} r={56} fill="#0E0E10" />
            <circle cx={200} cy={200} r={56} fill="none" stroke="#E2BE78" strokeOpacity={0.38} strokeWidth={1} />
            {/* the lit part is the real moon surface cut to tonight's shape;
                the photo itself is never mirrored */}
            <g transform="translate(200 200)">
              <g transform={waning ? "scale(-1 1)" : undefined}>
                <clipPath id="chandra-lit"><path d={d} /></clipPath>
                <g clipPath="url(#chandra-lit)">
                  <image
                    href={MOON_SRC}
                    x={-55}
                    y={-55}
                    width={110}
                    height={110}
                    preserveAspectRatio="xMidYMid slice"
                    transform={waning ? "scale(-1 1)" : undefined}
                  />
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
    </motion.div>
  );
}
