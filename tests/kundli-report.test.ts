// Complete Kundli report: the pure parts. Section grouping, stage and
// progress math, input hashing, the writer's reply format, the narrative QA,
// and a facts snapshot for the approved sample (2003-07-23 09:53 Chennai).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_UNITS, GROUPS, GROUPS_PER_STEP, STAGES, SECTIONS, inputHash, nextGroups, parseUnits, progressOf,
} from "@/lib/kundli-report/plan";
import { dropBadSentences, qaNarrative, sanitizeNarrative } from "@/lib/kundli-report/qa";
import { checkUnits } from "@/lib/kundli-report/writer";
import { computeReportFacts, sadeSatiFromSpans, yearWindow } from "@/lib/kundli-report/facts";
import { coreDigest, ratedPeriods, remedyPlan } from "@/lib/kundli-report/digest";
import { computeKundli } from "@/lib/kundli/index";
import { SIGNS, STARS } from "@/lib/kundli-report/format";

const filled = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, "Some written text for this part of the report."]));

// ── plan ───────────────────────────────────────────────────────────────────

test("plan: every narrative unit belongs to exactly one group, and stages run in contract order", () => {
  assert.equal(new Set(ALL_UNITS).size, ALL_UNITS.length);
  for (const p of ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]) assert.ok(ALL_UNITS.includes(`planet_${p}`));
  for (let h = 1; h <= 12; h++) assert.ok(ALL_UNITS.includes(`house_${h}`));
  const order = GROUPS.map((g) => STAGES.indexOf(g.stage));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.deepEqual(STAGES, ["chart", "planets", "timeline", "remedies", "pdf"]);
  assert.ok(!SECTIONS.some((s) => /numerolog/i.test(s.title)));
});

test("plan: each LLM call stays small enough to finish inside one step", () => {
  for (const g of GROUPS) {
    const words = g.units.reduce((a, u) => a + u.words, 0);
    assert.ok(words <= 2200, `${g.id} asks for ${words} words`);
  }
  const total = GROUPS.reduce((a, g) => a + g.units.reduce((b, u) => b + u.words, 0), 0);
  assert.ok(total > 12000 && total < 20000, `total ${total} words`);
});

test("plan: next groups are pending ones in order, at most GROUPS_PER_STEP", () => {
  assert.deepEqual(nextGroups({}).map((g) => g.id), GROUPS.slice(0, GROUPS_PER_STEP).map((g) => g.id));
  const first = filled(GROUPS[0].units.map((u) => u.id));
  assert.equal(nextGroups(first)[0].id, GROUPS[1].id);
  // a group with one unit missing is still pending
  const partial = filled(GROUPS[0].units.slice(1).map((u) => u.id));
  assert.equal(nextGroups(partial)[0].id, GROUPS[0].id);
  assert.deepEqual(nextGroups(filled(ALL_UNITS)), []);
});

test("progress: queued at 5, rises per group, rendering at 95, done at 100", () => {
  assert.deepEqual(progressOf({}), { status: "queued", stage: "chart", progress: 5 });
  assert.equal(progressOf({}, { rendering: true }).status, "writing");
  let last = 5;
  const text: Record<string, string> = {};
  for (const g of GROUPS) {
    Object.assign(text, filled(g.units.map((u) => u.id)));
    const p = progressOf(text);
    assert.ok(p.progress > last && p.progress <= 95);
    last = p.progress;
  }
  assert.deepEqual(progressOf(text), { status: "rendering", stage: "pdf", progress: 95 });
  assert.deepEqual(progressOf(text, { pdf: true }), { status: "done", stage: "pdf", progress: 100 });
  assert.equal(progressOf({}, { failed: true }).status, "failed");
  // stage follows the first pending group
  const upToPlanets = filled(GROUPS.filter((g) => g.stage === "chart").flatMap((g) => g.units.map((u) => u.id)));
  assert.equal(progressOf(upToPlanets).stage, "planets");
});

test("input hash: same person after cleaning gives the same key; any change gives another", () => {
  const a = { name: "Aarav Sharma", dob: "1995-08-14", tob: "06:45", place: "Varanasi" };
  assert.equal(inputHash(a), inputHash({ ...a, name: "aarav sharma", place: "VARANASI" }));
  assert.match(inputHash(a), /^[0-9a-f]{64}$/);
  assert.notEqual(inputHash(a), inputHash({ ...a, tob: "06:46" }));
  assert.notEqual(inputHash(a), inputHash({ ...a, tob: null }));
  assert.notEqual(inputHash(a), inputHash({ ...a, dob: "1995-08-15" }));
});

test("reply parsing: units need a following marker, so a cut-off reply keeps only finished parts", () => {
  const body = "A paragraph that is long enough to count as written text.";
  const reply = `=== summary\n${body}\n\n=== charts\n${body}\n=== end`;
  assert.deepEqual(Object.keys(parseUnits(reply, ["summary", "charts"])), ["summary", "charts"]);
  const cut = `=== summary\n${body}\n\n=== charts\n${body}`;
  assert.deepEqual(Object.keys(parseUnits(cut, ["summary", "charts"])), ["summary"]);
  assert.deepEqual(Object.keys(parseUnits(reply, ["charts"])), ["charts"]);
});

// ── QA ─────────────────────────────────────────────────────────────────────

test("QA: rejects forbidden house-style terms and content the engine does not calculate", () => {
  const bad = [
    "Your Lagna is Virgo.", "Your Rashi is Aries.", "Each Graha matters.", "The Rahu Mahadasha runs now.",
    "Su and Mo sit together.", "Saturn · Venus", "Look at the D10 chart.", "Your AK is Venus.", "Many things, e.g. this.",
    "Your numerology number is 7.", "A 30-year life map follows.", "More doshas and yogas to come in a future update.",
    "You have Neecha Bhanga Raja Yoga.", "Pitra dosha is present.", "This remedy will cure your illness.", "Success is guaranteed.",
  ];
  for (const s of bad) assert.equal(qaNarrative(s).ok, false, s);
  const good = "Your Ascendant is Virgo and your Moon sign is Aries. The Rahu main period runs until 2043. Saturn sits in your 10th house; the Navamsa supports Venus. Kemadruma Yoga and Sade Sati ask for care.";
  assert.deepEqual(qaNarrative(good), { ok: true, problems: [] });
});

test("QA: sanitizer fixes vocabulary and abbreviations mechanically, then passes", () => {
  const s = sanitizeNarrative("Your **Lagna** lord Mercury · the Rashi chart · the Mahadasha of Rahu, Antardasha of Venus, in the D9 and D10, your AK, e.g. this.");
  assert.equal(qaNarrative(s).ok, true, s);
  assert.match(s, /Ascendant lord/);
  assert.match(s, /main period/);
  assert.match(s, /sub-period/);
  assert.match(s, /Navamsa chart/);
  assert.match(s, /soul planet/);
  assert.doesNotMatch(s, /·|\*\*/);
});

test("QA: unfixable sentences are retried, then dropped on the last attempt", () => {
  const text = "Your Ascendant is Virgo, which makes you careful. Your lucky number is 5. Saturn rewards patience over many years.";
  const parsed = { summary: text };
  assert.deepEqual(checkUnits(parsed, false).units, {});
  const kept = checkUnits(parsed, true).units.summary;
  assert.ok(kept && !/lucky/i.test(kept) && /Saturn rewards/.test(kept));
  assert.equal(qaNarrative(dropBadSentences(text)).ok, true);
});

// ── facts ──────────────────────────────────────────────────────────────────

test("Sade Sati grouping: a short step back out of the signs does not split a cycle", () => {
  const iso = (y: number, m = 1) => new Date(Date.UTC(y, m - 1, 1)).toISOString();
  // Moon in Aries (0): Sade Sati is Saturn in Pisces (11), Aries (0), Taurus (1)
  const spans = [
    { sign: 10, start: iso(2022), end: iso(2025, 3) },
    { sign: 11, start: iso(2025, 3), end: iso(2027, 6) },
    { sign: 0, start: iso(2027, 6), end: iso(2027, 10) },
    { sign: 11, start: iso(2027, 10), end: iso(2028, 2) },
    { sign: 0, start: iso(2028, 2), end: iso(2030, 4) },
    { sign: 1, start: iso(2030, 4), end: iso(2032, 6) },
    { sign: 2, start: iso(2032, 6), end: iso(2034, 8) },
    { sign: 3, start: iso(2034, 8), end: iso(2037, 1) },
  ];
  const r = sadeSatiFromSpans(spans, 0);
  assert.equal(r.cycles.length, 1);
  assert.equal(r.cycles[0].start, iso(2025, 3));
  assert.equal(r.cycles[0].end, iso(2032, 6));
  assert.deepEqual(r.cycles[0].phases.map((p) => p.phase), ["rising", "peak", "rising", "peak", "setting"]);
  assert.deepEqual(r.small.map((s) => s.fromMoon), [4]);
});

test("year window: starts on the 1st of this month, or the next after the 15th", () => {
  const a = yearWindow(new Date("2026-12-10T06:00:00Z"));
  assert.equal(a.from.toISOString(), "2026-11-30T18:30:00.000Z");
  const b = yearWindow(new Date("2026-12-23T06:00:00Z"));
  assert.equal(b.from.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(b.to.toISOString(), "2027-12-31T18:30:00.000Z");
});

test("facts snapshot: 23 July 2003, 09:53, Chennai is Virgo Ascendant, Aries Moon, Bharani", async () => {
  const input = { name: "Sample Person", dob: "2003-07-23", tob: "09:53", place: "Chennai" };
  const k = await computeKundli({ dob: input.dob, tob: input.tob, lat: 13.0827, lon: 80.2707, tz: "Asia/Kolkata" });
  const f = await computeReportFacts(input, "Chennai, India", k, new Date("2026-12-23T06:00:00Z"));
  assert.equal(SIGNS[f.asc.sign], "Virgo");
  assert.equal(SIGNS[f.moon.sign], "Aries");
  assert.equal(STARS[f.moon.nakshatra], "Bharani");
  assert.equal(f.houses.length, 12);
  assert.equal(f.houses[0].lord, "mercury");
  assert.equal(f.savTotal, 337);
  assert.equal(Object.keys(f.vargas).length, 16);
  assert.equal(f.planets.jupiter.dignity, "exalted");
  assert.equal(f.planets.saturn.house, 10);
  assert.deepEqual(f.yogas.map((y) => y.id).sort(), ["budhaditya", "gaja_kesari", "kemadruma", "raja_yoga"]);
  assert.equal(f.checks.mangal.manglik, false);
  assert.equal(f.checks.kaalSarp, false);
  assert.equal(f.current.vimshottari[0].lord, "rahu");
  assert.equal(f.gochar.sadeSati, "rising");
  assert.ok(f.sadeSati.cycles.some((c) => c.start < f.generatedAt && f.generatedAt < c.end));
  assert.equal(f.year.monthly.length, 12);
  assert.ok(f.year.events.length > 10);
  assert.ok(JSON.stringify(f).length < 200000);
  // the fact sheet is already in house style
  const sheet = coreDigest(f);
  assert.equal(qaNarrative(sheet.replace(/Kala Sarpa Yoga/g, "")).ok, true, qaNarrative(sheet).problems.join("; "));
  assert.ok(ratedPeriods(f).length > 0);
  const rp = remedyPlan(f);
  assert.equal(rp.ascLord, "mercury");
  assert.equal(rp.fastingDay, "Wednesday");
  assert.equal(rp.planets[0].id, "mercury");
});
