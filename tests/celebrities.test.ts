// The celebrity list behind "Match with a celebrity": every entry must be a
// real, castable birth (a valid past date, a place, a time only in HH:MM),
// ids unique, and the Moon sign shown on the chip must be the one the chart
// engine casts for the same birth.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CELEBRITIES, FEATURED_IDS, celebShareText, celebritySides, searchCelebrities } from "@/lib/celebrities";
import { parseBirthInput } from "@/lib/reports/input";
import { computeKundli } from "@/lib/kundli/index";

test("ids are unique and the featured ones exist", () => {
  const ids = CELEBRITIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
  for (const id of FEATURED_IDS) assert.ok(ids.includes(id), `featured ${id} missing`);
  assert.equal(new Set(CELEBRITIES.map((c) => c.name)).size, ids.length, "duplicate name");
});

test("every birth is valid and accepted by the matching API's own validator", () => {
  const now = new Date();
  for (const c of CELEBRITIES) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.dob);
    assert.ok(m, `${c.id}: dob format`);
    const d = new Date(Date.UTC(+m![1], +m![2] - 1, +m![3]));
    assert.equal(d.toISOString().slice(0, 10), c.dob, `${c.id}: not a real date`);
    assert.ok(d.getTime() < now.getTime() && +m![1] >= 1900, `${c.id}: date out of range`);
    if (c.tob !== null) assert.match(c.tob, /^([01]\d|2[0-3]):[0-5]\d$/, `${c.id}: tob`);
    assert.ok(c.place.trim().length >= 2, `${c.id}: place empty`);
    assert.ok(c.name.trim() && c.about.trim() && c.aboutHi.trim(), `${c.id}: words missing`);
    assert.ok(c.gender === "m" || c.gender === "f", `${c.id}: gender`);
    assert.ok(Number.isInteger(c.moon) && c.moon >= 0 && c.moon < 12, `${c.id}: moon`);
    assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180 && c.tz.includes("/"), `${c.id}: coordinates`);
    assert.ok(!c.about.includes("\u00b7") && !c.name.includes("\u00b7"), `${c.id}: middle dot`);
    const p = parseBirthInput({ name: c.name, dob: c.dob, tob: c.tob, place: c.place }, now);
    assert.ok(p.ok, `${c.id}: rejected by parseBirthInput`);
  }
});

test("the chip's Moon sign is the one the engine casts", async () => {
  for (const c of CELEBRITIES) {
    const k = await computeKundli({ dob: c.dob, tob: c.tob, lat: c.lat, lon: c.lon, tz: c.tz });
    assert.equal(k.moonSign, c.moon, `${c.id}: moon sign ${k.moonSign}, data says ${c.moon}`);
  }
});

test("sides: opposite the celebrity, and 'couple' only for a man and a woman", () => {
  const musk = CELEBRITIES.find((c) => c.id === "elon-musk")!;
  const alia = CELEBRITIES.find((c) => c.id === "alia-bhatt")!;
  assert.deepEqual(celebritySides("f", musk), { user: "bride", couple: true });
  assert.deepEqual(celebritySides("male", alia), { user: "groom", couple: true });
  assert.deepEqual(celebritySides("m", musk), { user: "bride", couple: false });
  assert.deepEqual(celebritySides(null, alia), { user: "groom", couple: false });
});

test("search and the shared message", () => {
  assert.ok(searchCelebrities("elon").some((c) => c.id === "elon-musk"));
  assert.ok(searchCelebrities("cricketer").length >= 3);
  assert.equal(searchCelebrities("").length, CELEBRITIES.length);
  assert.equal(
    celebShareText("Elon Musk", 24.5, "Very good compatibility"),
    "My compatibility with Elon Musk: 24.5 of 36, very good compatibility. Check yours on Divasya: https://divasya.life",
  );
});
