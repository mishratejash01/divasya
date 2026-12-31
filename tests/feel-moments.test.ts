// The delight moments' rules (lib/feel-moments.ts): milestones, the daily
// visit count, birthdays, today's festival, the shown-once flags and the
// small formatters, plus the new feel events (lib/feel-core.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PUNYA_MILESTONES, STREAK_MILESTONES, addDays, crossedMilestone, dayMonth, deityFor, festivalToday, firstName,
  flagKey, fmtCount, isBirthday, localDay, nextVisit, parseVisit, shortHash, streakMilestone, takeOnce, ticksBetween,
  type FlagStore,
} from "../lib/feel-moments";
import { FEEL_MAP, resolveFeel } from "../lib/feel-core";

test("Punya milestones: crossing or landing on one counts, the highest wins, going down never does", () => {
  assert.deepEqual([...PUNYA_MILESTONES], [100, 500, 1000, 5000]);
  assert.equal(crossedMilestone(95, 106), 100);
  assert.equal(crossedMilestone(989, 1000), 1000);
  assert.equal(crossedMilestone(1000, 1011), null, "already past it");
  assert.equal(crossedMilestone(90, 99), null);
  assert.equal(crossedMilestone(480, 1200), 1000, "a big gift passing two: the higher one");
  assert.equal(crossedMilestone(1200, 400), null);
  assert.equal(crossedMilestone(500, 500), null);
  assert.equal(crossedMilestone(4990, 5001), 5000);
});

test("streak milestones: only a streak that just grew onto 3, 7, 21 or 40", () => {
  assert.deepEqual([...STREAK_MILESTONES], [3, 7, 21, 40]);
  assert.equal(streakMilestone(2, 3), 3);
  assert.equal(streakMilestone(6, 7), 7);
  assert.equal(streakMilestone(20, 21), 21);
  assert.equal(streakMilestone(39, 40), 40);
  assert.equal(streakMilestone(7, 7), null, "a second chant on the same day");
  assert.equal(streakMilestone(7, 8), null);
  assert.equal(streakMilestone(9, 1), null, "a broken streak");
  assert.equal(streakMilestone(5, 1), null);
});

test("days: local dates, calendar arithmetic across months and years, and day month labels", () => {
  assert.equal(localDay(new Date(2027, 0, 5, 23, 59)), "2027-01-05");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(dayMonth("2027-01-14"), "14 January");
  assert.equal(dayMonth("2027-11-02T10:30:00Z"), "2 November");
  assert.equal(dayMonth(null), null);
  assert.equal(dayMonth("soon"), null);
  assert.equal(dayMonth("2027-13-02"), null);
});

test("the daily visit: consecutive days count up, a gap starts again, never on day 1, once a day", () => {
  // the first day ever: counted, not shown
  let r = nextVisit(null, "2027-01-01");
  assert.deepEqual(r, { state: { last: "2027-01-01", n: 1 }, show: null });
  // a second open the same day: nothing
  r = nextVisit(r.state, "2027-01-01");
  assert.equal(r.show, null);
  assert.equal(r.state.n, 1);
  // the next day: Day 2
  r = nextVisit(r.state, "2027-01-02");
  assert.deepEqual(r, { state: { last: "2027-01-02", n: 2 }, show: 2 });
  r = nextVisit(r.state, "2027-01-02");
  assert.equal(r.show, null, "once per day");
  // across a month end
  assert.equal(nextVisit({ last: "2027-01-31", n: 9 }, "2027-02-01").show, 10);
  // a missed day starts again at 1, and Day 1 stays quiet
  r = nextVisit({ last: "2027-01-02", n: 2 }, "2027-01-04");
  assert.deepEqual(r, { state: { last: "2027-01-04", n: 1 }, show: null });
  // the clock going backwards changes nothing
  assert.deepEqual(nextVisit({ last: "2027-01-04", n: 3 }, "2027-01-03"), { state: { last: "2027-01-04", n: 3 }, show: null });
});

test("the stored visit is read safely", () => {
  assert.deepEqual(parseVisit('{"last":"2027-01-02","n":4}'), { last: "2027-01-02", n: 4 });
  assert.equal(parseVisit(null), null);
  assert.equal(parseVisit("nope"), null);
  assert.equal(parseVisit('{"last":"yesterday","n":4}'), null);
  assert.equal(parseVisit('{"last":"2027-01-02","n":0}'), null);
});

test("birthdays: the same day and month, and 29 February kept on 28 February in other years", () => {
  assert.equal(isBirthday("1995-08-14", "2027-08-14"), true);
  assert.equal(isBirthday("1995-08-14", "2027-08-15"), false);
  assert.equal(isBirthday("1995-08-14", "2027-07-14"), false);
  assert.equal(isBirthday("2000-02-29", "2028-02-29"), true);
  assert.equal(isBirthday("2000-02-29", "2027-02-28"), true);
  assert.equal(isBirthday("2000-02-29", "2028-02-28"), false, "a leap year keeps the real day");
  assert.equal(isBirthday(null, "2027-08-14"), false);
  assert.equal(isBirthday("", "2027-08-14"), false);
  assert.equal(firstName("  Aarav Kumar Sharma "), "Aarav");
  assert.equal(firstName(null), "");
});

test("today's festival is found by its date", () => {
  const list = [{ id: "a", date: "2027-01-13" }, { id: "b", date: "2027-01-14" }, { id: "c", date: "2027-01-14T00:00:00Z" }];
  assert.equal(festivalToday(list, "2027-01-14")?.id, "b");
  assert.equal(festivalToday(list, "2027-01-15"), null);
  assert.equal(festivalToday([], "2027-01-14"), null);
});

test("shown once: the first take wins, later ones do not, keys keep their parts apart", () => {
  const m = new Map<string, string>();
  const store: FlagStore = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
  const k = flagKey("birthday", "u1", 2027);
  assert.equal(takeOnce(store, k), true);
  assert.equal(takeOnce(store, k), false);
  assert.equal(takeOnce(store, flagKey("birthday", "u1", 2028)), true, "next year is a new occurrence");
  assert.equal(takeOnce(store, flagKey("birthday", "u2", 2027)), true, "another person");
  assert.notEqual(flagKey("punya", "u1", 100), flagKey("punya", "u11", 0));
  assert.notEqual(flagKey("a", null, "b"), flagKey("a", "b"));
  assert.ok(flagKey("x", 1).startsWith("divasya:moment:"));
  // storage that throws or is missing lets the moment play rather than lose it
  const broken: FlagStore = { getItem: () => { throw new Error("off"); }, setItem: () => { throw new Error("off"); } };
  assert.equal(takeOnce(broken, k), true);
  assert.equal(takeOnce(null, k), true);
});

test("formatters, count ticks, profile hashes and deity art", () => {
  assert.equal(fmtCount(1000), "1,000");
  assert.equal(fmtCount(5000), "5,000");
  assert.equal(fmtCount(100), "100");
  assert.equal(ticksBetween(0, 3.5, 4), 0);
  assert.equal(ticksBetween(3.5, 4, 4), 1);
  assert.equal(ticksBetween(0, 12, 4), 3);
  assert.equal(ticksBetween(12, 12, 4), 0);
  assert.equal(ticksBetween(0, 10, 0), 0);
  assert.equal(shortHash("1995-08-14|06:45|Varanasi"), shortHash("1995-08-14|06:45|Varanasi"));
  assert.notEqual(shortHash("1995-08-14|06:45|Varanasi"), shortHash("1995-08-14|06:46|Varanasi"));
  assert.deepEqual(deityFor("shiva"), { name: "Mahadev", art: "/spot/deity-shiva.webp" });
  assert.deepEqual(deityFor("unknown"), { name: "Shri Krishna", art: "/spot/deity-krishna.webp" });
  assert.deepEqual(deityFor(null), deityFor("krishna"));
});

test("the moments' feel events: the flame whooshes, blessings ring the bell, ticks stay silent", () => {
  const ON = { sound: true, vibration: true, voice: false };
  assert.deepEqual(resolveFeel("diyaLit", ON), { haptic: "medium", sound: "whoosh", voice: false });
  assert.equal(FEEL_MAP.blessing.sound, "bell");
  assert.equal(FEEL_MAP.storyDone.sound, "sparkle");
  assert.equal(FEEL_MAP.milestone.haptic, "success");
  assert.deepEqual(resolveFeel("countTick", ON), { haptic: "light", sound: null, voice: false });
  assert.equal(resolveFeel("verdict", { ...ON, vibration: false }).haptic, null);
  assert.equal(resolveFeel("blessing", { ...ON, sound: false }).sound, null);
});
