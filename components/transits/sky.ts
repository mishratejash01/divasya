// When does each planet change sign? The engine (/api/gochar) tells us where
// every planet is today; these helpers walk the client-side astronomical core
// (lib/astro-core, pure maths) forwards and backwards to find when a planet
// entered its sign and when it leaves, and when Saturn's 7½ years come next.

import { julianDay, planetLongitudes, sidereal, type PlanetName } from "@/lib/astro-core";
import type { GrahaId } from "../kundli/planet3d";

const NAME: Record<GrahaId, PlanetName> = {
  sun: "Sun", moon: "Moon", mars: "Mars", mercury: "Mercury", jupiter: "Jupiter",
  venus: "Venus", saturn: "Saturn", rahu: "Rahu", ketu: "Ketu",
};
const DAY = 86400000;
// step (days) and how far to look (days) for each planet
const STEP: Record<GrahaId, [number, number]> = {
  moon: [1 / 24, 4], sun: [0.5, 35], mercury: [0.5, 200], venus: [0.5, 300], mars: [1, 400],
  jupiter: [2, 800], saturn: [3, 1300], rahu: [3, 700], ketu: [3, 700],
};

export function signAt(id: GrahaId, at: Date): number {
  const jd = julianDay(at);
  return Math.floor(sidereal(planetLongitudes(jd)[NAME[id]], jd) / 30) % 12;
}

/** First moment (dir +1: after, -1: before) `at` when `test` stops holding, refined to the hour. */
function edge(id: GrahaId, at: Date, test: (sign: number) => boolean, dir: 1 | -1, stepDays: number, spanDays: number): Date | null {
  if (!test(signAt(id, at))) return null;
  let prev = at.getTime();
  for (let d = stepDays; d <= spanDays; d += stepDays) {
    const t = at.getTime() + dir * d * DAY;
    if (!test(signAt(id, new Date(t)))) {
      // bisect between the last time it held and this one
      let ok = prev, bad = t;
      while (Math.abs(bad - ok) > 3600000) {
        const mid = (ok + bad) / 2;
        if (test(signAt(id, new Date(mid)))) ok = mid; else bad = mid;
      }
      return new Date(dir > 0 ? bad : ok);
    }
    prev = t;
  }
  return null;
}

/** When the planet leaves its current sign (null if our model disagrees with the engine today). */
export function leaves(id: GrahaId, engineSign: number, now = new Date()): Date | null {
  const [st, span] = STEP[id];
  return edge(id, now, (s) => s === engineSign, 1, st, span);
}
/** When the planet entered its current sign. */
export function entered(id: GrahaId, engineSign: number, now = new Date()): Date | null {
  const [st, span] = STEP[id];
  return edge(id, now, (s) => s === engineSign, -1, st, span);
}

const houseFrom = (moon: number, sign: number) => (((sign - moon) % 12) + 12) % 12 + 1;
const inSadeSati = (moon: number) => (s: number) => [12, 1, 2].includes(houseFrom(moon, s));

/** Saturn's 7½ years against this Moon sign: the current stretch, or when the next one begins. */
export function sadeSati(moon: number, now = new Date()): { start: Date | null; end: Date | null; next: Date | null } {
  const test = inSadeSati(moon);
  if (test(signAt("saturn", now))) {
    return {
      start: edge("saturn", now, test, -1, 5, 3650),
      end: edge("saturn", now, test, 1, 5, 3650),
      next: null,
    };
  }
  // walk forward until Saturn reaches the 12th from the Moon (at most one 30-year lap)
  for (let d = 5; d <= 11000; d += 5) {
    const t = new Date(now.getTime() + d * DAY);
    if (test(signAt("saturn", t))) return { start: null, end: null, next: t };
  }
  return { start: null, end: null, next: null };
}
