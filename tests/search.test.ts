// Feature search on home: type part of a feature's name, a word people use
// for it, or its translated name, and the right screens come first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { searchFeatures, foldText, type FeatureDoc } from "@/lib/search";

const docs: FeatureDoc[] = [
  { id: "kundli", label: "My Kundli", hint: "Your birth chart, cast and read", group: "Astrology", keywords: ["janam kundali", "birth chart", "horoscope chart"] },
  { id: "rashifal", label: "Rashifal", hint: "Daily, weekly, monthly and yearly", group: "Astrology", keywords: ["horoscope", "rashi phal", "zodiac"] },
  { id: "matching", label: "Kundli Matching", hint: "36 gunas, Mangal dosha", group: "Astrology", keywords: ["marriage", "gun milan", "compatibility"] },
  { id: "mala", label: "Mala Jaap", hint: "Count your rounds", group: "Devotion", keywords: ["japa", "jap", "naam jap", "chant"], alt: ["மாலை ஜபம்"] },
];

const ids = (q: string) => searchFeatures(docs, q).map((d) => d.id);

test("an empty query returns nothing (home shows the full list instead)", () => {
  assert.deepEqual(ids("  "), []);
});

test("a name prefix ranks above a mention elsewhere", () => {
  assert.deepEqual(ids("kund"), ["kundli", "matching"]);
});

test("everyday words find the feature through its keywords", () => {
  assert.deepEqual(ids("horoscope"), ["rashifal", "kundli"]);
  assert.deepEqual(ids("marriage"), ["matching"]);
  assert.deepEqual(ids("japa"), ["mala"]);
});

test("case, accents and extra spaces do not matter", () => {
  assert.deepEqual(ids("  MALA   jaap "), ["mala"]);
  assert.equal(foldText("Pūjā  Vidhi"), "puja vidhi");
});

test("every word must match somewhere", () => {
  assert.deepEqual(ids("kundli marriage"), ["matching"]);
  assert.deepEqual(ids("kundli xyzzy"), []);
});

test("the translated name is searchable too", () => {
  assert.deepEqual(ids("ஜபம்"), ["mala"]);
});
