// ============================================================================
//  DIVASYA · Calendar — continuous anga timelines
//  Why not lib/panchang's angaSegments: its Newton step can overshoot a
//  boundary by more than its 0.1° wrap guard, read the overshoot as "359.9° to
//  go" and jump a whole cycle, so a day's second tithi/nakshatra comes back
//  ending at the 3-day clamp (e.g. Krishna Ekadashi 2026-07-10 "ends" 07-13).
//  Here the first step uses the forward distance and every later step the
//  signed (±180°) one, which cannot run away.
// ============================================================================

import { NAK, norm360, wrap180 } from "../astro/constants";
import type { Luminaries } from "../astro/types";
import type { LumFn } from "../panchang/angas";

export type AngaKind = "tithi" | "nakshatra" | "yoga" | "karana";

const DEF: Record<AngaKind, { step: number; units: number; angle: (l: Luminaries) => number; rate: (l: Luminaries) => number }> = {
  tithi: { step: 12, units: 30, angle: (l) => norm360(l.moon.lon - l.sun.lon), rate: (l) => l.moon.speed - l.sun.speed },
  nakshatra: { step: NAK, units: 27, angle: (l) => norm360(l.moon.lon), rate: (l) => l.moon.speed },
  yoga: { step: NAK, units: 27, angle: (l) => norm360(l.sun.lon + l.moon.lon), rate: (l) => l.moon.speed + l.sun.speed },
  karana: { step: 6, units: 60, angle: (l) => norm360(l.moon.lon - l.sun.lon), rate: (l) => l.moon.speed - l.sun.speed },
};

/** 0-based index of an anga at jd (tithi number = index + 1). */
export function indexAt(lum: LumFn, kind: AngaKind, jd: number): number {
  const d = DEF[kind];
  return Math.floor(d.angle(lum(jd)) / d.step) % d.units;
}

/** The JD at which the anga angle next (dir 1) or last (dir −1) equals `boundary`. */
export function crossing(lum: LumFn, kind: AngaKind, jd0: number, boundary: number, dir: 1 | -1): number {
  const d = DEF[kind];
  const l0 = lum(jd0);
  const dist = dir === 1 ? norm360(boundary - d.angle(l0)) : norm360(d.angle(l0) - boundary);
  let jd = jd0 + (dir * dist) / d.rate(l0);
  for (let i = 0; i < 20; i++) {
    const l = lum(jd);
    const step = wrap180(boundary - d.angle(l)) / d.rate(l);
    jd += step;
    if (Math.abs(step) < 1e-9) break;
  }
  return jd;
}

export interface AngaSeg { index: number; startJd: number; endJd: number }

/** Every segment overlapping [fromJd, toJd]; the first and last carry their true start and end. */
export function timeline(lum: LumFn, kind: AngaKind, fromJd: number, toJd: number): AngaSeg[] {
  const d = DEF[kind];
  const out: AngaSeg[] = [];
  let idx = indexAt(lum, kind, fromJd);
  let start = crossing(lum, kind, fromJd, idx * d.step, -1);
  for (let guard = 0; start < toJd && guard < 400; guard++) {
    const end = crossing(lum, kind, Math.max(start, fromJd), ((idx + 1) * d.step) % 360, 1);
    out.push({ index: idx, startJd: start, endJd: end });
    start = end;
    idx = indexAt(lum, kind, end + 1e-5); // ~1 s in: clear of the root's own tolerance
  }
  return out;
}
