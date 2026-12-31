// Place search ranking over the bundled city list (public/places.json).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildIndex, searchPlaces, type PlacesData } from "@/lib/places";

const index = buildIndex(JSON.parse(readFileSync(join(process.cwd(), "public", "places.json"), "utf8")) as PlacesData);
const first = (q: string) => searchPlaces(index, q)[0];

test("common prefixes find the big Indian city first", () => {
  assert.equal(first("var").name, "Varanasi");
  assert.equal(first("che").name, "Chennai");
  assert.equal(first("mum").name, "Mumbai");
  assert.equal(first("del").name, "Delhi");
});

test("display reads City, State, Country", () => {
  const v = first("varanasi");
  assert.equal(v.display, "Varanasi, Uttar Pradesh, India");
  assert.equal(v.tz, "Asia/Kolkata");
  assert.ok(Math.abs(v.lat - 25.3) < 0.2 && Math.abs(v.lon - 83.0) < 0.2);
  assert.ok(!v.display.includes("·"));
});

test("Indian places rank above foreign ones on a prefix, an exact foreign name still wins", () => {
  assert.ok(searchPlaces(index, "par").every((p, i, a) => i === 0 || !p.india || a[i - 1].india));
  assert.equal(first("london").country, "United Kingdom");
});

test("old names, typos, and a state qualifier", () => {
  assert.equal(first("bombay").name, "Mumbai");
  assert.equal(first("bangalore").name, "Bengaluru");
  assert.equal(first("varansi").name, "Varanasi");
  assert.equal(first("aurangabad, bihar").region, "Bihar");
});

test("fewer than two letters gives nothing, at most six rows", () => {
  assert.deepEqual(searchPlaces(index, "v"), []);
  assert.ok(searchPlaces(index, "ra").length <= 6);
});
