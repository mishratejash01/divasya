// Kundli-based muhurta: Tara bala (the day's nakshatra counted from the janma
// nakshatra, in cycles of nine) and Chandra bala (the day's Moon sign counted
// from the janma rashi). Every expected value below is counted by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { taraBala, chandraBala, applyPersonal, rankPersonal, ratingFor } from "@/lib/muhurta/personal";
import type { MuhurtaDay } from "@/lib/muhurta/index";

test("tara bala: count from janma, inclusive, in cycles of nine", () => {
  // Rohini → Rohini: count 1 → Janma
  assert.deepEqual(taraBala(3, 3), { count: 1, tara: 1, name: "Janma", good: true });
  // Ashwini → Krittika: count 3 → Vipat (unfavourable)
  assert.deepEqual(taraBala(0, 2), { count: 3, tara: 3, name: "Vipat", good: false });
  // Rohini → Ashwini wraps: (0 − 3 + 27) + 1 = 25; 25 − 18 = 7 → Vadha
  assert.deepEqual(taraBala(3, 0), { count: 25, tara: 7, name: "Vadha", good: false });
  // Revati → Ashwini: count 2 → Sampat
  assert.deepEqual(taraBala(26, 0), { count: 2, tara: 2, name: "Sampat", good: true });
  // Ashwini → Revati: count 27 → 9th of the third cycle → Param Mitra
  assert.deepEqual(taraBala(0, 26), { count: 27, tara: 9, name: "Param Mitra", good: true });
  // Ashwini → Magha: count 10 → the second cycle starts again at Janma
  assert.equal(taraBala(0, 9).name, "Janma");
  // Ashwini → Chitra: count 14 → 5 → Pratyari
  assert.deepEqual(taraBala(0, 13), { count: 14, tara: 5, name: "Pratyari", good: false });
  // all nine names, in order, from Ashwini
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => taraBala(0, d).name),
    ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhaka", "Vadha", "Mitra", "Param Mitra"],
  );
  // only 3, 5 and 7 are unfavourable
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((d) => !taraBala(0, d).good).map((d) => d + 1), [3, 5, 7]);
});

test("chandra bala: house of the day's Moon from janma rashi, good in 1, 3, 6, 7, 10, 11", () => {
  assert.deepEqual(chandraBala(4, 10), { house: 7, good: true });   // Simha → Kumbha
  assert.deepEqual(chandraBala(4, 4), { house: 1, good: true });
  assert.deepEqual(chandraBala(4, 5), { house: 2, good: false });
  assert.deepEqual(chandraBala(11, 0), { house: 2, good: false });  // Meena → Mesha wraps
  assert.deepEqual(chandraBala(11, 1), { house: 3, good: true });
  assert.deepEqual(chandraBala(0, 7), { house: 8, good: false });   // Chandrashtama
  assert.deepEqual(
    Array.from({ length: 12 }, (_, s) => chandraBala(0, s)).filter((c) => c.good).map((c) => c.house),
    [1, 3, 6, 7, 10, 11],
  );
});

const day = (score: number, date = "2026-12-10"): MuhurtaDay => ({
  date, score, rating: ratingFor(score), tithi: 5, nakshatra: 3, yoga: 2, reasons: ["auspicious nakshatra"],
});

test("rating thresholds match the muhurta engine", () => {
  assert.equal(ratingFor(75), "excellent");
  assert.equal(ratingFor(74), "good");
  assert.equal(ratingFor(60), "good");
  assert.equal(ratingFor(59), "neutral");
  assert.equal(ratingFor(45), "neutral");
  assert.equal(ratingFor(44), "avoid");
});

test("applyPersonal: favourable tara and chandra lift the score and say why", () => {
  // 70 + 6 (Sampat) + 6 (house 7) = 82 → excellent
  const d = applyPersonal(day(70), taraBala(26, 0), chandraBala(4, 10));
  assert.equal(d.score, 82);
  assert.equal(d.rating, "excellent");
  assert.deepEqual(d.reasons, ["auspicious nakshatra", "Tara bala: Sampat (favourable)", "Chandra bala: Moon in house 7 from your rashi (favourable)"]);
  assert.equal(d.tara.name, "Sampat");
  assert.equal(d.chandra.house, 7);
});

test("applyPersonal: unfavourable tara and Chandrashtama pull a day down", () => {
  // 83 − 12 (Vipat) + 6 (house 1) = 77
  assert.equal(applyPersonal(day(83), taraBala(0, 2), chandraBala(4, 4)).score, 77);
  // 60 − 12 (Vipat) − 15 (8th house) = 33 → avoid
  const d = applyPersonal(day(60), taraBala(0, 2), chandraBala(0, 7));
  assert.equal(d.score, 33);
  assert.equal(d.rating, "avoid");
  assert.ok(d.reasons.includes("Tara bala: Vipat (unfavourable)"));
  assert.ok(d.reasons.includes("Chandra bala: Moon in house 8 from your rashi (Chandrashtama, avoid)"));
  // 70 − 8 (house 2) + 6 (Janma) = 68
  assert.equal(applyPersonal(day(70), taraBala(3, 3), chandraBala(4, 5)).score, 68);
});

test("applyPersonal clamps to 0..100 and never mutates the input", () => {
  const hi = day(98);
  assert.equal(applyPersonal(hi, taraBala(0, 1), chandraBala(0, 0)).score, 100);
  assert.equal(hi.score, 98);
  assert.equal(hi.reasons.length, 1);
  assert.equal(applyPersonal(day(10), taraBala(0, 2), chandraBala(0, 7)).score, 0);
});

test("rankPersonal: best score first, earlier date breaks a tie", () => {
  const t = taraBala(0, 1), c = chandraBala(0, 0);
  const ranked = rankPersonal([
    applyPersonal(day(50, "2026-12-03"), t, c),
    applyPersonal(day(70, "2026-12-05"), t, c),
    applyPersonal(day(70, "2026-12-02"), t, c),
  ]);
  assert.deepEqual(ranked.map((d) => d.date), ["2026-12-02", "2026-12-05", "2026-12-03"]);
});
