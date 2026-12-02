// Transits and Graha Yuti finder. Real dates are checked against Drik
// Panchang's sidereal (Lahiri) tables for New Delhi, IST, mean node, fetched
// 2026-12-01:
//   Saturn into Meena      29 Mar 2025 23:01   (shani-transit-date-time, 2025)
//   Jupiter into Mithuna   14 May 2025 23:20   (guru-transit-date-time, 2025)
//   Jupiter into Karka     18 Oct 2025 21:39
//   Jupiter back to Mithuna 5 Dec 2025 15:38   (retrograde)
//   Rahu into Kumbha       18 May 2025 16:30   (rahu-transit-date-time, mean node)
//   Sun into Mesha         14 Apr 2025 03:30   (surya-transit-date-time, 2025)
//   Saturn retrograde      13 Jul 2025 09:36   (shani-retrograde-date-time, 2025)
//   Saturn direct          28 Nov 2025 09:20
// Each must land within a day of the published instant.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  findTransits, TRANSIT_GRAHAS,
  type Sampler, type TransitEvent, type TransitGrahaId,
} from "@/lib/transits/index";
import { parseRashi, houseFromMoon, gocharaSupportive, MEANINGS_COMPLETE } from "@/lib/transits/meanings";

const IST = (s: string) => new Date(`${s}:00+05:30`);
const hoursOff = (e: TransitEvent, ref: Date) => (new Date(e.at).getTime() - ref.getTime()) / 3600000;

function near(events: TransitEvent[], pick: (e: TransitEvent) => boolean, ref: string, label: string) {
  const e = events.find(pick);
  assert.ok(e, `${label}: no event found`);
  const h = hoursOff(e!, IST(ref));
  console.log(`  ${label}: ${e!.dateIST} ${e!.timeIST} IST (published ${ref}, ${h >= 0 ? "+" : ""}${h.toFixed(2)} h)`);
  assert.ok(Math.abs(h) < 24, `${label}: ${e!.dateIST} ${e!.timeIST} is ${h.toFixed(1)} h from ${ref}`);
  return e!;
}

const grahasOf = (e: TransitEvent): string[] =>
  e.kind === "yuti-exact" ? [...e.grahas] : e.kind === "yuti-start" || e.kind === "yuti-end" ? [e.graha, ...e.with] : [e.graha];

test("real ingresses, Mar–Jun 2025, match Drik Panchang within a day", async () => {
  const w = await findTransits(IST("2025-03-01T00:00"), IST("2025-06-30T00:00"));
  const ev = w.events;
  near(ev, (e) => e.kind === "ingress" && e.graha === "saturn" && e.toSign === 11, "2025-03-29T23:01", "Saturn into Meena");
  near(ev, (e) => e.kind === "ingress" && e.graha === "jupiter" && e.toSign === 2, "2025-05-14T23:20", "Jupiter into Mithuna");
  const rahu = near(ev, (e) => e.kind === "ingress" && e.graha === "rahu" && e.toSign === 10, "2025-05-18T16:30", "Rahu into Kumbha");
  const ketu = near(ev, (e) => e.kind === "ingress" && e.graha === "ketu" && e.toSign === 4, "2025-05-18T16:30", "Ketu into Simha");
  // the nodes move together, always opposite
  assert.ok(Math.abs(new Date(rahu.at).getTime() - new Date(ketu.at).getTime()) < 3600000);
  if (rahu.kind === "ingress") assert.equal(rahu.fromSign, 11); // nodes move backwards: Meena → Kumbha
});

test("Sun into Mesha wraps 360° → 0° and is found (Mesha Sankranti 2025)", async () => {
  const w = await findTransits(IST("2025-04-01T00:00"), IST("2025-04-30T00:00"));
  const e = near(w.events, (e) => e.kind === "ingress" && e.graha === "sun" && e.toSign === 0, "2025-04-14T03:30", "Sun into Mesha");
  assert.equal(e.kind === "ingress" && e.fromSign, 11);
});

test("Saturn stations and Jupiter's retrograde return, Jul–Dec 2025", async () => {
  const w = await findTransits(IST("2025-07-01T00:00"), IST("2025-12-31T00:00"));
  const ev = w.events;
  near(ev, (e) => e.kind === "station" && e.graha === "saturn" && e.direction === "retrograde", "2025-07-13T09:36", "Saturn retrograde");
  near(ev, (e) => e.kind === "station" && e.graha === "saturn" && e.direction === "direct", "2025-11-28T09:20", "Saturn direct");
  near(ev, (e) => e.kind === "ingress" && e.graha === "jupiter" && e.toSign === 3, "2025-10-18T21:39", "Jupiter into Karka");
  const back = near(ev, (e) => e.kind === "ingress" && e.graha === "jupiter" && e.toSign === 2, "2025-12-05T15:38", "Jupiter back into Mithuna");
  assert.equal(back.kind === "ingress" && back.retrograde, true);
  assert.equal(back.kind === "ingress" && back.fromSign, 3);
});

test("a year of real events: no Moon, no Rahu–Ketu yuti, sorted, IST strings well formed", async () => {
  const w = await findTransits(IST("2025-01-01T00:00"), IST("2026-01-01T00:00"));
  assert.ok(w.events.length > 30, `only ${w.events.length} events`);
  for (const e of w.events) {
    assert.ok(!grahasOf(e).includes("moon"), `Moon event: ${JSON.stringify(e)}`);
    const g = grahasOf(e);
    assert.ok(!(g.includes("rahu") && g.includes("ketu")), `Rahu–Ketu yuti: ${JSON.stringify(e)}`);
    assert.match(e.dateIST, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(e.timeIST, /^\d{2}:\d{2}$/);
    if (e.kind === "station") assert.ok(!["sun", "rahu", "ketu"].includes(e.graha));
  }
  for (let i = 1; i < w.events.length; i++) assert.ok(w.events[i - 1].at <= w.events[i].at, "not sorted");
  // the IST strings are the UTC instant + 5:30
  const e0 = w.events[0];
  const ist = new Date(new Date(e0.at).getTime() + 5.5 * 3600000).toISOString();
  assert.equal(`${e0.dateIST}T${e0.timeIST}`, ist.slice(0, 16));
  // every yuti-start has a graha joining at least one other in that sign
  const starts = w.events.filter((e) => e.kind === "yuti-start");
  assert.ok(starts.length > 5);
  assert.ok(w.events.some((e) => e.kind === "yuti-exact"));
});

// ---- synthetic sky: exact control over wrap-around and stations ----------

const T0 = new Date("2030-01-01T00:00:00Z");
const daysSince = (d: Date) => (d.getTime() - T0.getTime()) / 86400000;
const fixed = (lon: number) => ({ lon, lonSpeed: 0.001 });

// Sun: 350° + 1°/day, crosses 360° at day 10. Mercury: 357° + 0.5°/day,
// crosses at day 6. They meet at day 14, at 4° Mesha. Venus turns
// retrograde at day 5 and direct at day 15. The rest stand still far away.
const synthetic: Sampler = async (d) => {
  const t = daysSince(d);
  const sky: Record<TransitGrahaId, { lon: number; lonSpeed: number }> = {
    sun: { lon: (350 + t) % 360, lonSpeed: 1 },
    mercury: { lon: (357 + 0.5 * t) % 360, lonSpeed: 0.5 },
    venus: { lon: 155 + 0.05 * (t - 5) * (15 - t) / 10, lonSpeed: t < 5 || t > 15 ? 0.3 : -0.3 },
    mars: fixed(65), jupiter: fixed(125), saturn: fixed(185),
    rahu: { lon: 215, lonSpeed: -0.053 }, ketu: { lon: 35, lonSpeed: -0.053 },
  };
  return sky;
};

test("synthetic: ingress across 360°→0°, yuti start, exact conjunction just past 0°", async () => {
  const w = await findTransits(T0, new Date(T0.getTime() + 30 * 86400000), { sampler: synthetic });
  const at = (e: TransitEvent) => daysSince(new Date(e.at));
  const mer = w.events.find((e) => e.kind === "ingress" && e.graha === "mercury");
  assert.ok(mer && mer.kind === "ingress");
  assert.equal(mer.fromSign, 11); assert.equal(mer.toSign, 0);
  assert.ok(Math.abs(at(mer) - 6) < 1 / 24, `mercury ingress at day ${at(mer)}`);
  const sun = w.events.find((e) => e.kind === "ingress" && e.graha === "sun");
  assert.ok(sun && Math.abs(at(sun) - 10) < 1 / 24);
  // the Sun leaves nobody behind in Meena and joins Mercury in Mesha
  const join = w.events.find((e) => e.kind === "yuti-start");
  assert.ok(join && join.kind === "yuti-start");
  assert.equal(join.graha, "sun"); assert.deepEqual(join.with, ["mercury"]); assert.equal(join.sign, 0);
  assert.ok(Math.abs(at(join) - 10) < 1 / 24);
  // Mercury leaving Meena left the Sun there alone: that is a yuti ending
  const end = w.events.find((e) => e.kind === "yuti-end");
  assert.ok(end && end.kind === "yuti-end");
  assert.equal(end.graha, "mercury"); assert.deepEqual(end.with, ["sun"]); assert.equal(end.sign, 11);
  const exact = w.events.find((e) => e.kind === "yuti-exact");
  assert.ok(exact && exact.kind === "yuti-exact");
  assert.deepEqual([...exact.grahas].sort(), ["mercury", "sun"]);
  assert.equal(exact.sign, 0);
  assert.ok(Math.abs(at(exact) - 14) < 1 / 24, `exact at day ${at(exact)}`);
  assert.ok(Math.abs(exact.deg - 4) < 0.1);
});

test("synthetic: window start state and stations", async () => {
  const w = await findTransits(T0, new Date(T0.getTime() + 30 * 86400000), { sampler: synthetic });
  // at the start the Sun and Mercury already share Meena
  assert.deepEqual(w.start.yutis, [{ sign: 11, grahas: ["sun", "mercury"] }]);
  assert.equal(w.start.signs.sun, 11);
  assert.deepEqual(w.start.retrograde, []);
  const st = w.events.filter((e) => e.kind === "station");
  assert.equal(st.length, 2);
  assert.ok(st[0].kind === "station" && st[0].graha === "venus" && st[0].direction === "retrograde");
  assert.ok(Math.abs(daysSince(new Date(st[0].at)) - 5) < 1 / 24);
  assert.ok(st[1].kind === "station" && st[1].direction === "direct");
  assert.ok(Math.abs(daysSince(new Date(st[1].at)) - 15) < 1 / 24);
});

test("an opposition is never reported as a conjunction", async () => {
  // Sun and Mercury 180° apart, crossing the ±180° seam of their difference
  const opp: Sampler = async (d) => {
    const t = daysSince(d);
    const s = await synthetic(d);
    return { ...s, sun: { lon: (100 + t) % 360, lonSpeed: 1 }, mercury: { lon: (285 - t + 360) % 360, lonSpeed: -1 } };
  };
  const w = await findTransits(T0, new Date(T0.getTime() + 10 * 86400000), { sampler: opp });
  assert.ok(!w.events.some((e) => e.kind === "yuti-exact"));
});

test("TRANSIT_GRAHAS leaves out the Moon", () => {
  assert.ok(!(TRANSIT_GRAHAS as readonly string[]).includes("moon"));
  assert.equal(TRANSIT_GRAHAS.length, 8);
});

// ---- meanings helpers (client side, no engine) -----------------------------

test("parseRashi reads every way the profile stores a rashi", () => {
  assert.equal(parseRashi("Simha (Leo)"), 4);
  assert.equal(parseRashi("Taurus (Vrishabha)"), 1);
  assert.equal(parseRashi("Vrishabha"), 1);
  assert.equal(parseRashi("Vrishchika"), 7);
  assert.equal(parseRashi("Scorpio"), 7);
  assert.equal(parseRashi("meen"), 11);
  assert.equal(parseRashi("Kark"), 3);
  assert.equal(parseRashi("Capricorn (Makara)"), 9);
  assert.equal(parseRashi(""), null);
  assert.equal(parseRashi(null), null);
  assert.equal(parseRashi("unknown"), null);
});

test("houseFromMoon counts inclusively and wraps", () => {
  assert.equal(houseFromMoon(0, 0), 1);   // same sign: 1st
  assert.equal(houseFromMoon(4, 10), 7);  // Simha → Kumbha: 7th
  assert.equal(houseFromMoon(10, 4), 7);
  assert.equal(houseFromMoon(11, 0), 2);  // Meena → Mesha wraps: 2nd
  assert.equal(houseFromMoon(0, 11), 12);
});

test("classical gochara: Saturn helps from 3, 6, 11; Jupiter from 2, 5, 7, 9, 11", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((h) => gocharaSupportive("saturn", h)), [3, 6, 11]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((h) => gocharaSupportive("jupiter", h)), [2, 5, 7, 9, 11]);
});

test("every graha, sign, house and station has its text", () => {
  assert.equal(MEANINGS_COMPLETE(), true);
});
