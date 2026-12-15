// The 12 Jyotirlingas and the 51 Shakti Peethas: counts, ids, locations,
// directions, search and the state/country grouping.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  JYOTIRLINGAS, SHAKTI_PEETHAS, UNCERTAIN_REGION,
  jyotirlingaMaps, peethaMaps, matchesQuery, searchJyotirlingas, searchPeethas, groupPeethas,
  searchHiddenSacred, hiddenTempleMaps,
} from "@/lib/sacred-sites";
import { SACRED_STATES } from "@/lib/hidden-sacred";
import { directionsUrl } from "@/lib/maps";

const DIR = "https://www.google.com/maps/dir/?api=1&destination=";

test("exactly 12 Jyotirlingas and 51 Shakti Peethas, numbered 1..n", () => {
  assert.equal(JYOTIRLINGAS.length, 12);
  assert.equal(SHAKTI_PEETHAS.length, 51);
  assert.deepEqual(JYOTIRLINGAS.map((j) => j.n), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.deepEqual(SHAKTI_PEETHAS.map((p) => p.n), Array.from({ length: 51 }, (_, i) => i + 1));
});

test("ids are unique across both lists and url-safe", () => {
  const ids = [...JYOTIRLINGAS, ...SHAKTI_PEETHAS].map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
});

test("every Jyotirlinga has a name, deity form, town, state and note", () => {
  for (const j of JYOTIRLINGAS) {
    for (const k of ["name", "deity", "town", "state", "note"] as const) assert.ok(j[k].trim(), `${j.id}.${k}`);
  }
});

test("disputed Jyotirlingas name their alternative claim", () => {
  const by = (id: string) => JYOTIRLINGAS.find((j) => j.id === id)!;
  assert.match(by("vaidyanath").note, /Parli/);
  assert.match(by("nageshwar").note, /Aundha/);
  assert.match(by("nageshwar").note, /Jageshwar/);
  assert.match(by("bhimashankar").note, /Guwahati|Dakini/);
});

test("every Shakti Peetha has a name, a place and a region", () => {
  for (const p of SHAKTI_PEETHAS) {
    assert.ok(p.name.trim(), `${p.id}.name`);
    assert.ok(p.place.trim(), `${p.id}.place`);
    assert.ok(p.region.trim(), `${p.id}.region`);
    assert.ok(p.country.trim(), `${p.id}.country`);
  }
});

test("Peetha countries are only the ones the tradition spans", () => {
  const allowed = new Set(["India", "Bangladesh", "Nepal", "Pakistan", "Sri Lanka", "Tibet (China)", "Unknown"]);
  for (const p of SHAKTI_PEETHAS) assert.ok(allowed.has(p.country), `${p.id}: ${p.country}`);
});

test("uncertain Peethas sit in their own group and explain why", () => {
  for (const p of SHAKTI_PEETHAS) {
    if (p.uncertain) {
      assert.equal(p.region, UNCERTAIN_REGION, p.id);
      assert.ok(p.note.trim(), `${p.id} needs a note`);
    } else {
      assert.notEqual(p.region, UNCERTAIN_REGION, p.id);
    }
  }
  assert.ok(SHAKTI_PEETHAS.some((p) => p.uncertain));
});

test("every Jyotirlinga builds a Google Maps directions URL", () => {
  for (const j of JYOTIRLINGAS) {
    const url = directionsUrl(jyotirlingaMaps(j));
    assert.ok(url.startsWith(DIR), url);
    assert.ok(new URL(url).searchParams.get("destination")!.includes(j.state), url);
  }
});

test("every located Peetha builds a URL; only uncertain ones have none", () => {
  for (const p of SHAKTI_PEETHAS) {
    const m = peethaMaps(p);
    if (p.uncertain) {
      assert.equal(m, null, p.id);
      continue;
    }
    assert.ok(m, p.id);
    const url = directionsUrl(m);
    assert.ok(url.startsWith(DIR), url);
    assert.ok(url.length < 2048);
  }
});

test("search ignores case, accents and extra spaces, and needs every word", () => {
  assert.ok(matchesQuery(["Kashi Vishwanath", "Varanasi"], "  VARANASI "));
  assert.ok(matchesQuery(["Somanātha"], "somanatha"));
  assert.ok(matchesQuery(["Kamakhya Temple", "Guwahati", "Assam"], "kamakhya assam"));
  assert.ok(!matchesQuery(["Kamakhya Temple", "Guwahati", "Assam"], "kamakhya bengal"));
  assert.ok(matchesQuery(["anything"], ""));
  assert.ok(matchesQuery(["x", undefined, ""], "x"));
});

test("Jyotirlinga search covers name, deity, town and state", () => {
  assert.deepEqual(searchJyotirlingas(JYOTIRLINGAS, "maharashtra").map((j) => j.id).sort(), ["bhimashankar", "grishneshwar", "trimbakeshwar"]);
  assert.deepEqual(searchJyotirlingas(JYOTIRLINGAS, "ujjain").map((j) => j.id), ["mahakaleshwar"]);
  assert.equal(searchJyotirlingas(JYOTIRLINGAS, "").length, 12);
  assert.equal(searchJyotirlingas(JYOTIRLINGAS, "zzzz").length, 0);
});

test("Peetha search covers name, place, region, Devi, Bhairava and body part", () => {
  assert.ok(searchPeethas(SHAKTI_PEETHAS, "kamakhya").some((p) => p.id === "kamakhya"));
  assert.ok(searchPeethas(SHAKTI_PEETHAS, "bangladesh").length >= 5);
  assert.ok(searchPeethas(SHAKTI_PEETHAS, "bangladesh").every((p) => p.country === "Bangladesh"));
  assert.ok(searchPeethas(SHAKTI_PEETHAS, "vishalakshi").some((p) => p.region === "Uttar Pradesh"));
  assert.ok(searchPeethas(SHAKTI_PEETHAS, "tongue").length >= 1);
  assert.equal(searchPeethas(SHAKTI_PEETHAS, "").length, 51);
});

test("grouping keeps every Peetha once: Indian states first, then countries, uncertain last", () => {
  const groups = groupPeethas(SHAKTI_PEETHAS);
  const flat = groups.flatMap((g) => g.items.map((p) => p.id));
  assert.equal(flat.length, 51);
  assert.equal(new Set(flat).size, 51);
  for (const g of groups) for (const p of g.items) assert.equal(p.region, g.region);
  const kinds = groups.map((g) => (g.region === UNCERTAIN_REGION ? 2 : g.items[0].country === "India" ? 0 : 1));
  assert.deepEqual(kinds, [...kinds].sort((a, b) => a - b));
  assert.equal(groups.at(-1)!.region, UNCERTAIN_REGION);
  // states sorted by name within India
  const india = groups.filter((g) => g.items[0].country === "India" && g.region !== UNCERTAIN_REGION).map((g) => g.region);
  assert.deepEqual(india, [...india].sort((a, b) => a.localeCompare(b)));
  // items in source order within a group
  for (const g of groups) assert.deepEqual(g.items.map((p) => p.n), [...g.items.map((p) => p.n)].sort((a, b) => a - b));
});

test("grouping a filtered list drops empty groups", () => {
  const groups = groupPeethas(searchPeethas(SHAKTI_PEETHAS, "kamakhya"));
  assert.ok(groups.length >= 1);
  assert.ok(groups.every((g) => g.items.length > 0));
});

// The Hidden Sacred screen (lib/hidden-sacred.ts) has no deity field, so
// "deity" is matched through the temple's name and its one-line essence.
test("Hidden Sacred search: empty query finds nothing to list (the state shelf shows instead)", () => {
  assert.deepEqual(searchHiddenSacred(SACRED_STATES, ""), []);
  assert.deepEqual(searchHiddenSacred(SACRED_STATES, "   "), []);
});

test("Hidden Sacred search covers temple name, place, state and essence", () => {
  const ids = (q: string) => searchHiddenSacred(SACRED_STATES, q).map((h) => h.temple.id);
  assert.ok(ids("vindhyavasini").includes("vindhyavasini-devi-temple-mirzapur"));
  assert.ok(ids("mirzapur").includes("vindhyavasini-devi-temple-mirzapur"));
  assert.ok(ids("sangam").includes("lalita-devi-temple-prayagraj")); // from the essence
  const up = searchHiddenSacred(SACRED_STATES, "uttar pradesh");
  const upState = SACRED_STATES.find((s) => s.id === "uttar-pradesh")!;
  assert.equal(up.length, upState.temples.length);
  assert.ok(up.every((h) => h.state.id === "uttar-pradesh"));
  assert.deepEqual(ids("zzzzqqq"), []);
});

test("Hidden Sacred hits keep state order then temple order", () => {
  const all = searchHiddenSacred(SACRED_STATES, "temple");
  const pos = (h: (typeof all)[number]) => [SACRED_STATES.indexOf(h.state), h.state.temples.indexOf(h.temple)];
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [pos(all[i - 1]), pos(all[i])];
    assert.ok(a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]));
  }
});

test("every Hidden Sacred temple builds a directions URL, blank places included", () => {
  let blank = 0;
  for (const s of SACRED_STATES) for (const t of s.temples) {
    if (!t.place.trim()) blank++;
    const url = directionsUrl(hiddenTempleMaps(s, t));
    assert.ok(url.startsWith(DIR), url);
    const dest = new URL(url).searchParams.get("destination")!;
    assert.ok(dest.includes(t.name) && dest.includes(s.name) && dest.endsWith("India"), dest);
    assert.ok(!dest.includes(", ,"), dest);
  }
  assert.ok(blank > 0, "fixture should include temples with no place");
});
