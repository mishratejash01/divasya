// Rashifal for every period. The period key decides which cached row every
// visitor shares, so the IST boundaries have to be exact: a key computed in
// UTC would hand Indian readers yesterday's text until 05:30.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RASHIS, parseRashi, isPeriod, parseLang, periodWindow, cacheSeconds,
  houseFrom, skyEvents, describeSky, rangeLabel, type Snapshot,
} from "@/lib/rashifal";

test("twelve rashis in order, Sanskrit and English names", () => {
  assert.equal(RASHIS.length, 12);
  assert.deepEqual(RASHIS.map((r) => r.index), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(RASHIS[0].sa, "Mesha");
  assert.equal(RASHIS[0].en, "Aries");
  assert.equal(RASHIS[1].sa, "Vrishabha");
  assert.equal(RASHIS[11].sa, "Meena");
  assert.equal(RASHIS[11].en, "Pisces");
});

test("parseRashi: the shapes profile.rashi actually holds", () => {
  assert.equal(parseRashi("Vrishabha"), 1);
  assert.equal(parseRashi("Taurus (Vrishabha)"), 1);
  assert.equal(parseRashi("Taurus"), 1);
  assert.equal(parseRashi("Meena"), 11);
  assert.equal(parseRashi("Leo (Simha)"), 4);
  assert.equal(parseRashi("  vrishchika "), 7);
  assert.equal(parseRashi("Scorpio"), 7);
});

test("parseRashi: the Sanskrit name wins when the two disagree", () => {
  // the onboarding fallback stores the western sun sign; the Vedic rashi is the Sanskrit one
  assert.equal(parseRashi("Leo (Kanya)"), 5);
});

test("parseRashi: common spellings and Devanagari", () => {
  assert.equal(parseRashi("Karkata"), 3);
  assert.equal(parseRashi("Vrischika"), 7);
  assert.equal(parseRashi("Dhanus"), 8);
  assert.equal(parseRashi("Makar"), 9);
  assert.equal(parseRashi("Kumbh"), 10);
  assert.equal(parseRashi("Meen"), 11);
  assert.equal(parseRashi("मेष"), 0);
  assert.equal(parseRashi("वृषभ"), 1);
});

test("parseRashi: index strings 0 to 11 only", () => {
  assert.equal(parseRashi("0"), 0);
  assert.equal(parseRashi("11"), 11);
  assert.equal(parseRashi("12"), null);
  assert.equal(parseRashi("-1"), null);
  assert.equal(parseRashi("1.5"), null);
  assert.equal(parseRashi(""), null);
  assert.equal(parseRashi("   "), null);
  assert.equal(parseRashi(null), null);
  assert.equal(parseRashi(undefined), null);
  assert.equal(parseRashi("Ophiuchus"), null);
});

test("isPeriod and parseLang", () => {
  assert.ok(isPeriod("daily") && isPeriod("weekly") && isPeriod("monthly") && isPeriod("yearly"));
  assert.ok(!isPeriod("hourly") && !isPeriod("") && !isPeriod(null));
  assert.equal(parseLang(null), "en");
  assert.equal(parseLang(""), "en");
  assert.equal(parseLang("ta"), "ta");
  assert.equal(parseLang("mr"), "mr");
  assert.equal(parseLang("fr"), null);
  assert.equal(parseLang("EN"), null);
});

const iso = (d: Date) => d.toISOString();

test("daily: the IST date, not the UTC date", () => {
  // 18:29Z is 23:59 IST on the 1st; 18:30Z is midnight IST on the 2nd
  const a = periodWindow("daily", new Date("2026-12-01T18:29:59Z"));
  assert.equal(a.key, "2026-12-01");
  assert.equal(iso(a.start), "2026-11-30T18:30:00.000Z");
  assert.equal(iso(a.end), "2026-12-01T18:30:00.000Z");
  assert.deepEqual([a.from, a.to], ["2026-12-01", "2026-12-01"]);
  const b = periodWindow("daily", new Date("2026-12-01T18:30:00Z"));
  assert.equal(b.key, "2026-12-02");
});

test("weekly: keyed by the Monday that starts the IST week", () => {
  // Wednesday 2 December 2026 IST
  const w = periodWindow("weekly", new Date("2026-12-02T04:00:00Z"));
  assert.equal(w.key, "2026-11-30");
  assert.equal(iso(w.start), "2026-11-29T18:30:00.000Z");
  assert.equal(iso(w.end), "2026-12-06T18:30:00.000Z");
  assert.deepEqual([w.from, w.to], ["2026-11-30", "2026-12-06"]);
  // Sunday belongs to the week that began the Monday before
  assert.equal(periodWindow("weekly", new Date("2026-12-06T12:00:00Z")).key, "2026-11-30");
  // Sunday 23:59 IST vs Monday 00:00 IST
  assert.equal(periodWindow("weekly", new Date("2026-12-06T18:29:00Z")).key, "2026-11-30");
  assert.equal(periodWindow("weekly", new Date("2026-12-06T18:30:00Z")).key, "2026-12-07");
  // a Monday is its own key
  assert.equal(periodWindow("weekly", new Date("2026-12-07T06:00:00Z")).key, "2026-12-07");
});

test("weekly: a week that spans the new year", () => {
  // Friday 1 January 2027 IST: the week began Monday 28 December 2026
  const w = periodWindow("weekly", new Date("2027-01-01T06:00:00Z"));
  assert.equal(w.key, "2026-12-28");
  assert.deepEqual([w.from, w.to], ["2026-12-28", "2027-01-03"]);
});

test("monthly and yearly roll over at IST midnight", () => {
  const m = periodWindow("monthly", new Date("2026-12-15T10:00:00Z"));
  assert.equal(m.key, "2026-12");
  assert.equal(iso(m.start), "2026-11-30T18:30:00.000Z");
  assert.equal(iso(m.end), "2026-12-31T18:30:00.000Z");
  assert.deepEqual([m.from, m.to], ["2026-12-01", "2026-12-31"]);
  // 31 Dec 18:30Z is already 1 January in India
  assert.equal(periodWindow("monthly", new Date("2026-12-31T18:29:00Z")).key, "2026-12");
  assert.equal(periodWindow("monthly", new Date("2026-12-31T18:30:00Z")).key, "2027-01");
  assert.equal(periodWindow("yearly", new Date("2026-12-31T18:29:00Z")).key, "2026");
  const y = periodWindow("yearly", new Date("2026-12-31T18:30:00Z"));
  assert.equal(y.key, "2027");
  assert.deepEqual([y.from, y.to], ["2027-01-01", "2027-12-31"]);
  assert.equal(iso(y.start), "2026-12-31T18:30:00.000Z");
  // February in a leap year
  const f = periodWindow("monthly", new Date("2028-02-10T00:00:00Z"));
  assert.deepEqual([f.key, f.from, f.to], ["2028-02", "2028-02-01", "2028-02-29"]);
});

test("cacheSeconds never outlives the period", () => {
  // a shared cache must not serve today's text after IST midnight
  const now = new Date("2026-12-01T18:20:00Z"); // 10 minutes before IST midnight
  assert.equal(cacheSeconds("daily", now), 600);
  assert.equal(cacheSeconds("daily", new Date("2026-12-01T06:00:00Z")), 3600);
  assert.ok(cacheSeconds("weekly", new Date("2026-12-02T06:00:00Z")) <= 6 * 3600);
  assert.equal(cacheSeconds("yearly", new Date("2026-06-01T00:00:00Z")), 86400);
  assert.ok(cacheSeconds("daily", new Date("2026-12-01T18:29:59.900Z")) >= 1);
});

test("houseFrom counts the rashi itself as the first house", () => {
  assert.equal(houseFrom(1, 1), 1);
  assert.equal(houseFrom(1, 2), 2);
  assert.equal(houseFrom(1, 0), 12);
  assert.equal(houseFrom(11, 0), 2);
  assert.equal(houseFrom(0, 6), 7);
});

const snap = (at: string, over: Partial<Snapshot["grahas"]> = {}): Snapshot => ({
  at: new Date(at),
  grahas: {
    sun: { sign: 7, retro: false }, moon: { sign: 4, retro: false, nakshatra: 10 },
    mars: { sign: 8, retro: false }, mercury: { sign: 7, retro: false },
    jupiter: { sign: 2, retro: true }, venus: { sign: 6, retro: false },
    saturn: { sign: 11, retro: false }, rahu: { sign: 10, retro: true }, ketu: { sign: 4, retro: true },
    ...over,
  },
});

test("skyEvents: sign changes and stations between samples", () => {
  const s = [
    snap("2026-12-01T00:00:00Z"),
    snap("2026-12-02T00:00:00Z", { moon: { sign: 5, retro: false, nakshatra: 11 } }),
    snap("2026-12-03T00:00:00Z", { moon: { sign: 5, retro: false }, venus: { sign: 7, retro: false }, jupiter: { sign: 2, retro: false } }),
  ];
  const ev = skyEvents(s);
  assert.deepEqual(
    ev.map((e) => [e.type, e.graha, e.from ?? null, e.to ?? null, e.at.toISOString().slice(0, 10)]),
    [
      ["ingress", "moon", 4, 5, "2026-12-02"],
      ["direct", "jupiter", null, null, "2026-12-03"],
      ["ingress", "venus", 6, 7, "2026-12-03"],
    ]
  );
});

test("skyEvents: nodes never report stations; skip leaves a graha out", () => {
  const s = [
    snap("2026-12-01T00:00:00Z"),
    snap("2026-12-02T00:00:00Z", { rahu: { sign: 10, retro: false }, moon: { sign: 5, retro: false } }),
  ];
  assert.deepEqual(skyEvents(s), [{ type: "ingress", graha: "moon", from: 4, to: 5, at: new Date("2026-12-02T00:00:00Z") }]);
  assert.deepEqual(skyEvents(s, { skip: ["moon"] }), []);
});

test("describeSky: houses counted from the chosen rashi, events dated", () => {
  const start = snap("2026-11-29T18:30:00Z");
  const w = periodWindow("weekly", new Date("2026-12-02T04:00:00Z"));
  const text = describeSky({
    rashi: 1, window: w, start,
    events: [{ type: "ingress", graha: "venus", from: 6, to: 7, at: new Date("2026-12-03T00:00:00Z") }],
  });
  assert.match(text, /Vrishabha \(Taurus\)/);
  assert.match(text, /Sun in Vrishchika, the 7th house from Vrishabha/);
  assert.match(text, /Jupiter in Mithuna, the 2nd house from Vrishabha, retrograde/);
  // nodes always move backward: saying so tells the reader nothing
  assert.doesNotMatch(text, /Rahu in Kumbha[^\n]*retrograde/);
  assert.match(text, /3 December: Venus moves from Tula \(6th\) into Vrishchika \(7th\)/);
});

test("describeSky: monthly and yearly leave the Moon out", () => {
  const w = periodWindow("monthly", new Date("2026-12-15T00:00:00Z"));
  const text = describeSky({ rashi: 0, window: w, start: snap("2026-11-30T18:30:00Z"), events: [] });
  assert.doesNotMatch(text, /Moon/);
  assert.match(text, /No graha changes sign/);
});

test("rangeLabel reads naturally for each period", () => {
  assert.equal(rangeLabel("daily", "2026-12-02", "2026-12-02", "en-IN"), "Wednesday, 2 December");
  assert.equal(rangeLabel("weekly", "2026-12-01", "2026-12-07", "en-IN"), "1 – 7 December");
  assert.equal(rangeLabel("weekly", "2026-11-30", "2026-12-06", "en-IN"), "30 November – 6 December");
  assert.equal(rangeLabel("weekly", "2026-12-28", "2027-01-03", "en-IN"), "28 December 2026 – 3 January 2027");
  assert.equal(rangeLabel("monthly", "2026-12-01", "2026-12-31", "en-IN"), "December 2026");
  assert.equal(rangeLabel("yearly", "2026-01-01", "2026-12-31", "en-IN"), "2026");
  // other scripts come from Intl, not from the English dictionary
  assert.match(rangeLabel("monthly", "2026-12-01", "2026-12-31", "ta-IN"), /டிசம்பர்/);
});
