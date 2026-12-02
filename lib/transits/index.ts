// ============================================================================
//  DIVASYA · Transits and Graha Yuti finder
//  Walks a date window one day at a time and reports what the sky does in it:
//  sign ingresses (Sun … Ketu, never the Moon, which changes sign every ~2.5
//  days), retrograde and direct stations (Mars … Saturn), and conjunctions —
//  when grahas start and stop sharing a sign, and the moment two of them meet
//  in longitude. Each event is bisected to within a few minutes.
//  Sidereal (Lahiri), mean node, as everywhere else in the app.
// ============================================================================

import { computePositions } from "../astro/engine";
import { norm360, wrap180 } from "../astro/constants";
import { inZone } from "../astro/time";

export const TRANSIT_GRAHAS = ["sun", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"] as const;
export type TransitGrahaId = (typeof TRANSIT_GRAHAS)[number];

/** The grahas that visibly turn back: the Sun never does, the mean nodes always move backwards. */
export const STATION_GRAHAS: readonly TransitGrahaId[] = ["mars", "mercury", "jupiter", "venus", "saturn"];

const isNode = (g: TransitGrahaId) => g === "rahu" || g === "ketu";
const isNodePair = (a: TransitGrahaId, b: TransitGrahaId) => isNode(a) && isNode(b);

interface EventTime {
  /** UTC instant, ISO */
  at: string;
  /** India Standard Time, for display */
  dateIST: string; // YYYY-MM-DD
  timeIST: string; // HH:mm
}

export type TransitEvent = EventTime & (
  | { kind: "ingress"; graha: TransitGrahaId; fromSign: number; toSign: number; retrograde: boolean }
  | { kind: "station"; graha: TransitGrahaId; direction: "retrograde" | "direct"; sign: number }
  /** `graha` enters `sign`, where `with` already are */
  | { kind: "yuti-start"; graha: TransitGrahaId; with: TransitGrahaId[]; sign: number }
  /** `graha` leaves `sign`, where `with` remain */
  | { kind: "yuti-end"; graha: TransitGrahaId; with: TransitGrahaId[]; sign: number }
  /** two grahas at the same longitude; `deg` is degrees within the sign */
  | { kind: "yuti-exact"; grahas: [TransitGrahaId, TransitGrahaId]; sign: number; deg: number }
);

export interface TransitWindow {
  from: string;
  to: string;
  /** the sky at `from`, so a list that starts today knows what is already under way */
  start: {
    signs: Record<TransitGrahaId, number>;
    retrograde: TransitGrahaId[];
    yutis: { sign: number; grahas: TransitGrahaId[] }[];
  };
  events: TransitEvent[];
}

export type Sky = Record<TransitGrahaId, { lon: number; lonSpeed: number }>;
export type Sampler = (d: Date) => Promise<Sky>;

const engineSampler: Sampler = async (d) => {
  const p = (await computePositions(d)).positions;
  const out = {} as Sky;
  for (const g of TRANSIT_GRAHAS) out[g] = { lon: p[g].lon, lonSpeed: p[g].lonSpeed };
  return out;
};

export const signOf = (lon: number): number => Math.floor(norm360(lon) / 30) % 12;

const DAY = 86400000;
const RESOLUTION = 5 * 60000; // bisect to 5 minutes: well inside the ~1 h target

function istStamp(t: number): EventTime {
  const z = inZone(new Date(t), "Asia/Kolkata");
  return { at: new Date(t).toISOString(), dateIST: z.toFormat("yyyy-MM-dd"), timeIST: z.toFormat("HH:mm") };
}

interface Sample { t: number; sky: Sky }

/** Narrow [lo, hi] to the moment `state` stops matching its value at lo. */
async function bisect(lo: Sample, hi: Sample, state: (s: Sky) => number | boolean, sample: Sampler) {
  const s0 = state(lo.sky);
  while (hi.t - lo.t > RESOLUTION) {
    const t = Math.round((lo.t + hi.t) / 2);
    const mid = { t, sky: await sample(new Date(t)) };
    if (state(mid.sky) === s0) lo = mid; else hi = mid;
  }
  return { lo, hi };
}

const ORDER: Record<TransitEvent["kind"], number> = { ingress: 0, "yuti-end": 1, "yuti-start": 2, station: 3, "yuti-exact": 4 };

export async function findTransits(from: Date, to: Date, opts: { sampler?: Sampler } = {}): Promise<TransitWindow> {
  const sample = opts.sampler ?? engineSampler;
  const t0 = from.getTime(), t1 = to.getTime();
  if (!(t1 > t0)) throw new Error("findTransits: `to` must be after `from`");

  // daily grid, last point clipped to `to`
  const grid: Sample[] = [];
  for (let t = t0; ; t = Math.min(t + DAY, t1)) {
    grid.push({ t, sky: await sample(new Date(t)) });
    if (t >= t1) break;
  }

  const events: TransitEvent[] = [];

  for (let i = 0; i + 1 < grid.length; i++) {
    const a = grid[i], b = grid[i + 1];

    for (const g of TRANSIT_GRAHAS) {
      // sign ingress
      const sa = signOf(a.sky[g].lon), sb = signOf(b.sky[g].lon);
      if (sa !== sb) {
        const { lo, hi } = await bisect(a, b, (s) => signOf(s[g].lon), sample);
        const toSign = signOf(hi.sky[g].lon);
        events.push({
          ...istStamp(hi.t), kind: "ingress", graha: g, fromSign: sa, toSign,
          retrograde: !isNode(g) && hi.sky[g].lonSpeed < 0,
        });
        // A yuti only begins or ends when someone changes sign, so read it off
        // the two sides of this same ingress: the timestamps then agree exactly.
        const others = TRANSIT_GRAHAS.filter((o) => o !== g && !isNodePair(g, o));
        const joined = others.filter((o) => signOf(hi.sky[o].lon) === toSign);
        const left = others.filter((o) => signOf(lo.sky[o].lon) === sa);
        if (joined.length) events.push({ ...istStamp(hi.t), kind: "yuti-start", graha: g, with: joined, sign: toSign });
        if (left.length) events.push({ ...istStamp(hi.t), kind: "yuti-end", graha: g, with: left, sign: sa });
      }

      // station: the sign of the daily motion flips
      if (STATION_GRAHAS.includes(g) && (a.sky[g].lonSpeed < 0) !== (b.sky[g].lonSpeed < 0)) {
        const { hi } = await bisect(a, b, (s) => s[g].lonSpeed < 0, sample);
        events.push({
          ...istStamp(hi.t), kind: "station", graha: g,
          direction: hi.sky[g].lonSpeed < 0 ? "retrograde" : "direct", sign: signOf(hi.sky[g].lon),
        });
      }
    }

    // exact conjunctions: the longitude difference changes sign near zero
    // (the |diff| < 90° guard keeps the ±180° seam, an opposition, out)
    for (let x = 0; x < TRANSIT_GRAHAS.length; x++) {
      for (let y = x + 1; y < TRANSIT_GRAHAS.length; y++) {
        const p = TRANSIT_GRAHAS[x], q = TRANSIT_GRAHAS[y];
        if (isNodePair(p, q)) continue;
        const diff = (s: Sky) => wrap180(s[p].lon - s[q].lon);
        const da = diff(a.sky), db = diff(b.sky);
        if ((da < 0) === (db < 0) || Math.abs(da) > 90 || Math.abs(db) > 90) continue;
        const { hi } = await bisect(a, b, (s) => diff(s) < 0, sample);
        const lon = norm360(hi.sky[p].lon);
        events.push({
          ...istStamp(hi.t), kind: "yuti-exact", grahas: [p, q],
          sign: signOf(lon), deg: Math.round((lon % 30) * 100) / 100,
        });
      }
    }
  }

  events.sort((m, n) => (m.at < n.at ? -1 : m.at > n.at ? 1 : ORDER[m.kind] - ORDER[n.kind]));

  // the sky at the window's start
  const s0 = grid[0].sky;
  const signs = {} as Record<TransitGrahaId, number>;
  for (const g of TRANSIT_GRAHAS) signs[g] = signOf(s0[g].lon);
  const bySign = new Map<number, TransitGrahaId[]>();
  for (const g of TRANSIT_GRAHAS) bySign.set(signs[g], [...(bySign.get(signs[g]) ?? []), g]);
  const yutis = [...bySign.entries()]
    .filter(([, gs]) => gs.length > 1)
    .sort(([a], [b]) => a - b)
    .map(([sign, grahas]) => ({ sign, grahas }));

  return {
    from: from.toISOString(), to: to.toISOString(),
    start: { signs, retrograde: STATION_GRAHAS.filter((g) => s0[g].lonSpeed < 0), yutis },
    events,
  };
}
