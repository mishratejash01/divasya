// Mangal (Kuja) dosha on hand-built charts. Signs are 0 = Mesha … 11 = Meena.
// Mars's house from a reference is counted inclusively: same sign = house 1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mangalDosha, mangalPair } from "@/lib/matching/mangal";

test("no dosha: Mars in 3rd, 5th and 6th from Lagna, Moon and Venus", () => {
  // Mars in Mithuna (2): from Mesha (0) = 3, from Kumbha (10) = 5, from Makara (9) = 6
  const r = mangalDosha({ mars: 2, lagna: 0, moon: 10, venus: 9 });
  assert.deepEqual(r.houses, { lagna: 3, moon: 5, venus: 6 });
  assert.deepEqual(r.triggered, []);
  assert.equal(r.strength, 0);
  assert.equal(r.cancelled, false);
  assert.equal(r.manglik, false);
});

test("the 2nd house counts (South Indian convention)", () => {
  // Mars in Tula (6): from Kanya (5) = 2, from Tula = 1, from Makara (9) = 10
  const r = mangalDosha({ mars: 6, lagna: 5, moon: 6, venus: 9 });
  assert.deepEqual(r.houses, { lagna: 2, moon: 1, venus: 10 });
  assert.deepEqual(r.triggered, ["lagna", "moon"]);
  assert.equal(r.strength, 2);
  assert.equal(r.manglik, true);
});

test("all three references: 1st from Lagna, 4th from Moon, 8th from Venus", () => {
  // Mars in Karka (3, debilitated: no cancellation)
  const r = mangalDosha({ mars: 3, lagna: 3, moon: 0, venus: 8 });
  assert.deepEqual(r.houses, { lagna: 1, moon: 4, venus: 8 });
  assert.equal(r.strength, 3);
  assert.equal(r.cancellation, null);
  assert.equal(r.manglik, true);
});

test("7th and 12th trigger", () => {
  const r = mangalDosha({ mars: 11, lagna: 0, moon: 5, venus: 2 });
  assert.deepEqual(r.houses, { lagna: 12, moon: 7, venus: 10 });
  assert.deepEqual(r.triggered, ["lagna", "moon"]);
});

test("Mars conjunct Venus is the 1st house from Venus", () => {
  const r = mangalDosha({ mars: 4, lagna: 0, moon: 2, venus: 4 });
  assert.deepEqual(r.houses, { lagna: 5, moon: 3, venus: 1 });
  assert.deepEqual(r.triggered, ["venus"]);
  assert.equal(r.strength, 1);
  assert.equal(r.manglik, true);
});

test("Mars in its own sign cancels: Mesha and Vrishchika", () => {
  const a = mangalDosha({ mars: 7, lagna: 7, moon: 4, venus: 1 });
  assert.equal(a.strength, 3); // 1st, 4th, 7th: the dosha is there…
  assert.equal(a.cancelled, true); // …and cancelled
  assert.equal(a.cancellation, "own_sign");
  assert.equal(a.manglik, false);
  const b = mangalDosha({ mars: 0, lagna: 6, moon: 2, venus: 3 });
  assert.equal(b.houses.lagna, 7);
  assert.equal(b.cancellation, "own_sign");
  assert.equal(b.manglik, false);
});

test("exalted Mars (Makara) cancels", () => {
  const r = mangalDosha({ mars: 9, lagna: 3, moon: 2, venus: 5 });
  assert.equal(r.houses.lagna, 7);
  assert.equal(r.cancellation, "exalted");
  assert.equal(r.manglik, false);
});

test("no cancellation is reported when there is no dosha to cancel", () => {
  // Mars in its own Mesha, but 3rd, 5th and 6th from the references
  const none = mangalDosha({ mars: 0, lagna: 10, moon: 8, venus: 7 });
  assert.deepEqual(none.houses, { lagna: 3, moon: 5, venus: 6 });
  assert.equal(none.strength, 0);
  assert.equal(none.cancelled, false);
  assert.equal(none.cancellation, null);
});

test("birth time unknown: Lagna is left out, Moon and Venus still count", () => {
  const r = mangalDosha({ mars: 3, lagna: null, moon: 0, venus: 8 });
  assert.deepEqual(r.houses, { lagna: null, moon: 4, venus: 8 });
  assert.deepEqual(r.triggered, ["moon", "venus"]);
  assert.equal(r.strength, 2);
  assert.equal(r.lagnaKnown, false);
});

const manglik = mangalDosha({ mars: 3, lagna: 3, moon: 0, venus: 8 });
const clean = mangalDosha({ mars: 2, lagna: 0, moon: 10, venus: 9 });
const cancelled = mangalDosha({ mars: 7, lagna: 7, moon: 4, venus: 1 });

test("pair: both manglik cancel each other", () => {
  const p = mangalPair(manglik, manglik);
  assert.equal(p.status, "mutual");
  assert.equal(p.compatible, true);
});

test("pair: one manglik, uncancelled, is a mismatch for that side", () => {
  assert.deepEqual(mangalPair(manglik, clean), { status: "groom_only", compatible: false });
  assert.deepEqual(mangalPair(clean, manglik), { status: "bride_only", compatible: false });
});

test("pair: a dosha cancelled by Mars's own sign does not count against a clean partner", () => {
  assert.deepEqual(mangalPair(cancelled, clean), { status: "clear", compatible: true });
  assert.deepEqual(mangalPair(clean, cancelled), { status: "clear", compatible: true });
});

test("pair: neither has the dosha", () => {
  assert.deepEqual(mangalPair(clean, clean), { status: "clear", compatible: true });
});
