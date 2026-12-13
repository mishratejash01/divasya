// Google Maps directions links. Format per Google's Maps URLs documentation
// (developers.google.com/maps/documentation/urls/get-started, read 2026-12-01):
// https://www.google.com/maps/dir/?api=1&destination=<encoded>, where the
// destination is a place name, an address or "lat,lng", spaces as %20 or +,
// and the comma encoded as %2C.
import { test } from "node:test";
import assert from "node:assert/strict";
import { directionsUrl, destinationFor, openDirections } from "@/lib/maps";

const BASE = "https://www.google.com/maps/dir/?api=1&destination=";

test("name, place, state and country joined and fully encoded", () => {
  const url = directionsUrl({ name: "Kashi Vishwanath Temple", place: "Varanasi", state: "Uttar Pradesh", country: "India" });
  assert.equal(url, BASE + "Kashi%20Vishwanath%20Temple%2C%20Varanasi%2C%20Uttar%20Pradesh%2C%20India");
});

test("commas are sent as %2C, never raw", () => {
  const url = directionsUrl({ name: "A", place: "B" });
  const dest = url.slice(BASE.length);
  assert.ok(!dest.includes(","), dest);
  assert.ok(dest.includes("%2C"), dest);
});

test("characters that would break the query are encoded", () => {
  const url = directionsUrl({ name: "Patalpuri Temple & Akshayavat", place: "Prayagraj #1 ?x=1" });
  const dest = url.slice(BASE.length);
  assert.ok(!/[&#?= ]/.test(dest), dest);
  assert.equal(decodeURIComponent(dest), "Patalpuri Temple & Akshayavat, Prayagraj #1 ?x=1");
  // the only query keys are api and destination
  const q = new URL(url).searchParams;
  assert.deepEqual([...q.keys()], ["api", "destination"]);
  assert.equal(q.get("destination"), "Patalpuri Temple & Akshayavat, Prayagraj #1 ?x=1");
});

test("non-Latin names survive the round trip", () => {
  const url = directionsUrl({ name: "विशालाक्षी मंदिर", place: "वाराणसी" });
  assert.equal(new URL(url).searchParams.get("destination"), "विशालाक्षी मंदिर, वाराणसी");
});

test("coordinates are preferred over the name when both are known", () => {
  const url = directionsUrl({ name: "Bhimeswar Dham", place: "Guwahati", lat: 26.0971, lon: 91.6961 });
  assert.equal(url, BASE + "26.0971%2C91.6961");
});

test("zero is a real coordinate, not a missing one", () => {
  assert.equal(destinationFor({ name: "X", lat: 0, lon: 0 }), "0,0");
});

test("half a coordinate pair, NaN or out of range falls back to the name", () => {
  assert.equal(destinationFor({ name: "Somnath Temple", place: "Veraval", lat: 20.88 }), "Somnath Temple, Veraval");
  assert.equal(destinationFor({ name: "Somnath Temple", lat: Number.NaN, lon: 70.4 }), "Somnath Temple");
  assert.equal(destinationFor({ name: "Somnath Temple", lat: 95, lon: 70.4 }), "Somnath Temple");
  assert.equal(destinationFor({ name: "Somnath Temple", lat: 20.88, lon: 200 }), "Somnath Temple");
});

test("missing and blank fields are skipped, no stray commas", () => {
  assert.equal(destinationFor({ name: "Naimisharanya", place: "", state: "Uttar Pradesh" }), "Naimisharanya, Uttar Pradesh");
  assert.equal(destinationFor({ name: "  Naimisharanya  ", place: "   ", state: undefined, country: "India" }), "Naimisharanya, India");
  assert.equal(destinationFor({ name: "Kedarnath Temple" }), "Kedarnath Temple");
});

test("a part already present as a whole segment is not repeated", () => {
  // "Kedarnath Temple, Kedarnath" stays (a town, not a repeat); "X, Varanasi, Varanasi" does not
  assert.equal(destinationFor({ name: "Kedarnath Temple", place: "Kedarnath", state: "Uttarakhand" }), "Kedarnath Temple, Kedarnath, Uttarakhand");
  assert.equal(destinationFor({ name: "Vishalakshi Temple, Varanasi", place: "Varanasi", state: "Uttar Pradesh" }), "Vishalakshi Temple, Varanasi, Uttar Pradesh");
});

test("an empty name with no coordinates throws: there is nowhere to go", () => {
  assert.throws(() => directionsUrl({ name: "   " }));
});

test("the link stays well under Google's 2,048 character limit for real data", () => {
  const url = directionsUrl({ name: "Patalpuri Temple and Akshayavat", place: "Prayagraj", state: "Uttar Pradesh", country: "India" });
  assert.ok(url.length < 2048);
});

test("openDirections opens the link in a new tab and returns it", () => {
  const calls: unknown[][] = [];
  const g = globalThis as unknown as { window?: unknown };
  const had = "window" in g;
  const prev = g.window;
  g.window = { open: (...a: unknown[]) => { calls.push(a); return null; } };
  try {
    const url = openDirections({ name: "Kamakhya Temple", place: "Guwahati", state: "Assam" });
    assert.equal(url, BASE + "Kamakhya%20Temple%2C%20Guwahati%2C%20Assam");
    assert.deepEqual(calls, [[url, "_blank"]]);
  } finally {
    if (had) g.window = prev; else delete g.window;
  }
});

test("openDirections on the server is a harmless no-op", () => {
  const g = globalThis as unknown as { window?: unknown };
  const had = "window" in g;
  const prev = g.window;
  delete g.window;
  try {
    assert.equal(openDirections({ name: "Kamakhya Temple" }), BASE + "Kamakhya%20Temple");
  } finally {
    if (had) g.window = prev;
  }
});
