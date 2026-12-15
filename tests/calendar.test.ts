// The monthly calendar: observance days, Tamil/Malayalam solar months, regional
// month names and eras, and search. Expected dates come from Drik Panchang's
// 2026 lists for New Delhi (28°38′08″N, 77°13′28″E, Asia/Kolkata), fetched
// 2026-12-01 from https://www.drikpanchang.com/vrats/… (pages cited per table).
import { test } from "node:test";
import assert from "node:assert/strict";
import { month, search } from "@/lib/calendar";
import { resolveObservance, type KaalDay } from "@/lib/calendar/rules";
import { lunarRegional, gujaratiVikram, solarRegional } from "@/lib/calendar/regional";
import type { CalDay, CalObservance } from "@/lib/calendar/types";

const DELHI = { lat: 28 + 38 / 60 + 8 / 3600, lon: 77 + 13 / 60 + 28 / 3600, tz: "Asia/Kolkata" };
const ist = (s: string) => Date.parse(`2026-${s.slice(0, 5)}T${s.slice(6)}:00+05:30`);
type Row = [observed: string, begins: string, ends: string]; // "MM-DD", "MM-DD HH:MM" (IST)

// https://www.drikpanchang.com/vrats/sankashti-chaturthi-dates.html?year=2026
// "observed on the day when there is moonrise while Chaturthi Tithi is prevailing"
const SANKASHTI: Row[] = [
  ["01-06", "01-06 08:01", "01-07 06:52"], ["02-05", "02-05 00:09", "02-06 00:22"],
  ["03-06", "03-06 17:53", "03-07 19:17"], ["04-05", "04-05 11:59", "04-06 14:10"],
  ["05-05", "05-05 05:24", "05-06 07:51"], ["06-03", "06-03 21:21", "06-04 23:30"],
  ["07-03", "07-03 11:20", "07-04 12:39"], ["08-02", "08-01 23:07", "08-02 23:15"],
  ["08-31", "08-31 08:50", "09-01 07:41"], ["09-29", "09-29 17:09", "09-30 14:55"],
  ["10-29", "10-29 01:06", "10-29 22:09"], ["11-27", "11-27 09:48", "11-28 06:39"],
  ["12-26", "12-26 20:04", "12-27 17:12"],
];
// https://www.drikpanchang.com/vrats/vinayaka-chaturthi-dates.html?year=2026
// "observed when Chaturthi Tithi prevails during midday"
const VINAYAKA: Row[] = [
  ["01-22", "01-22 02:47", "01-23 02:28"], ["02-21", "02-20 14:38", "02-21 13:00"],
  ["03-22", "03-21 23:56", "03-22 21:16"], ["04-20", "04-20 07:27", "04-21 04:14"],
  ["05-20", "05-19 14:18", "05-20 11:06"], ["06-18", "06-17 21:38", "06-18 18:58"],
  ["07-17", "07-17 06:27", "07-18 04:42"], ["08-16", "08-15 17:28", "08-16 16:52"],
  ["09-14", "09-14 07:06", "09-15 07:44"], ["10-14", "10-13 23:27", "10-15 01:13"],
  ["11-13", "11-12 18:09", "11-13 20:42"], ["12-13", "12-12 14:06", "12-13 16:47"],
];
// https://www.drikpanchang.com/vrats/pradoshdates.html?year=2026
// "day is fixed when Trayodashi Tithi falls during Pradosh Kaal which starts after Sunset"
const PRADOSH: Row[] = [
  ["01-01", "01-01 01:47", "01-01 22:22"], ["01-16", "01-15 20:16", "01-16 22:21"],
  ["01-30", "01-30 11:09", "01-31 08:25"], ["02-14", "02-14 16:01", "02-15 17:04"],
  ["03-01", "02-28 20:43", "03-01 19:09"], ["03-16", "03-16 09:40", "03-17 09:23"],
  ["03-30", "03-30 07:09", "03-31 06:55"], ["04-15", "04-15 00:12", "04-15 22:31"],
  ["04-28", "04-28 18:51", "04-29 19:51"], ["05-14", "05-14 11:20", "05-15 08:31"],
  ["05-28", "05-28 07:56", "05-29 09:50"], ["06-12", "06-12 19:36", "06-13 16:07"],
  ["06-27", "06-26 22:22", "06-28 00:43"], ["07-12", "07-12 02:04", "07-12 22:29"],
  ["07-26", "07-26 13:57", "07-27 16:14"], ["08-10", "08-10 08:00", "08-11 04:54"],
  ["08-25", "08-25 06:20", "08-26 07:59"], ["09-08", "09-08 14:42", "09-09 12:30"],
  ["09-24", "09-23 22:50", "09-24 23:18"], ["10-08", "10-07 23:16", "10-08 22:15"],
  ["10-23", "10-23 14:35", "10-24 13:36"], ["11-06", "11-06 10:30", "11-07 10:47"],
  ["11-22", "11-22 04:56", "11-23 02:36"], ["12-06", "12-06 00:51", "12-07 02:22"],
  ["12-21", "12-21 17:36", "12-22 14:23"],
];
// https://www.drikpanchang.com/vrats/masik-shivaratri-dates.html?year=2026
// "Shivaratri Pujan is suggested during midnight which is known as Nishita Kaal"
const SHIVARATRI: Row[] = [
  ["01-16", "01-16 22:21", "01-18 00:03"], ["02-15", "02-15 17:04", "02-16 17:34"],
  ["03-17", "03-17 09:23", "03-18 08:25"], ["04-15", "04-15 22:31", "04-16 20:11"],
  ["05-15", "05-15 08:31", "05-16 05:11"], ["06-13", "06-13 16:07", "06-14 12:19"],
  ["07-12", "07-12 22:29", "07-13 18:49"], ["08-11", "08-11 04:54", "08-12 01:52"],
  ["09-09", "09-09 12:30", "09-10 10:33"], ["10-08", "10-08 22:15", "10-09 21:35"],
  ["11-07", "11-07 10:47", "11-08 11:27"], ["12-07", "12-07 02:22", "12-08 04:12"],
];
// https://www.drikpanchang.com/vrats/masik-kalashtami-dates.html?year=2026
// "Ashtami should prevail at least for one Ghati after Pradosh … Otherwise
//  Kalashtami fasting day is moved to previous day"
const KALASHTAMI: Row[] = [
  ["01-10", "01-10 08:23", "01-11 10:20"], ["02-09", "02-09 05:01", "02-10 07:27"],
  ["03-11", "03-11 01:54", "03-12 04:19"], ["04-10", "04-09 21:19", "04-10 23:15"],
  ["05-09", "05-09 14:02", "05-10 15:06"], ["06-08", "06-08 03:24", "06-09 03:23"],
  ["07-07", "07-07 13:24", "07-08 12:21"], ["08-05", "08-05 20:42", "08-06 18:52"],
  ["09-04", "09-04 02:25", "09-05 00:13"], ["10-03", "10-03 07:59", "10-04 05:51"],
  ["11-01", "11-01 14:51", "11-02 13:10"], ["12-01", "12-01 00:11", "12-01 23:13"],
  ["12-30", "12-30 12:36", "12-31 12:32"],
];
// https://www.drikpanchang.com/vrats/ekadashidates.html?year=2026 (Smartha days)
const EKADASHI: [string, string, string, string][] = [
  ["01-14", "Shattila", "01-13 15:17", "01-14 17:52"], ["01-29", "Jaya", "01-28 16:35", "01-29 13:55"],
  ["02-13", "Vijaya", "02-12 12:22", "02-13 14:25"], ["02-27", "Amalaki", "02-27 00:33", "02-27 22:32"],
  ["03-15", "Papamochani", "03-14 08:10", "03-15 09:16"], ["03-29", "Kamada", "03-28 08:45", "03-29 07:46"],
  ["04-13", "Varuthini", "04-13 01:16", "04-14 01:08"], ["04-27", "Mohini", "04-26 18:06", "04-27 18:15"],
  ["05-13", "Apara", "05-12 14:52", "05-13 13:29"], ["05-27", "Padmini", "05-26 05:10", "05-27 06:21"],
  ["06-11", "Parama", "06-11 00:57", "06-11 22:36"], ["06-25", "Nirjala", "06-24 18:12", "06-25 20:09"],
  ["07-10", "Yogini", "07-10 08:16", "07-11 05:22"], ["07-25", "Devshayani", "07-24 09:12", "07-25 11:34"],
  ["08-09", "Kamika", "08-08 13:59", "08-09 11:04"], ["08-23", "Shravana Putrada", "08-23 02:00", "08-24 04:18"],
  ["09-07", "Aja", "09-06 19:29", "09-07 17:03"], ["09-22", "Parsva", "09-21 20:00", "09-22 21:43"],
  ["10-06", "Indira", "10-06 02:07", "10-07 00:34"], ["10-22", "Papankusha", "10-21 14:11", "10-22 14:47"],
  ["11-05", "Rama", "11-04 11:03", "11-05 10:35"], ["11-20", "Devutthana", "11-20 07:15", "11-21 06:31"],
  ["12-04", "Utpanna", "12-03 23:03", "12-04 23:44"], ["12-20", "Mokshada", "12-19 22:09", "12-20 20:14"],
];

// One pass over 2026 at Delhi, shared by the fixture tests (and timed).
let year2026: Promise<{ days: CalDay[]; worstMs: number }> | null = null;
function delhi2026() {
  year2026 ??= (async () => {
    const days: CalDay[] = [];
    let worstMs = 0;
    for (let m = 1; m <= 12; m++) {
      const t = Date.now();
      const r = await month(2026, m, DELHI.lat, DELHI.lon, DELHI.tz);
      worstMs = Math.max(worstMs, Date.now() - t);
      days.push(...r.days);
    }
    return { days, worstMs };
  })();
  return year2026;
}
const kept = (days: CalDay[], id: string) =>
  days.flatMap((d) => d.observances.filter((o) => o.id === id && o.on === "observed").map((o) => ({ d, o })));

function checkTable(id: string, rows: Row[]) {
  test(`${id}: every 2026 Delhi date matches Drik Panchang, tithi times within 2 min`, async () => {
    const { days } = await delhi2026();
    const got = kept(days, id);
    assert.deepEqual(got.map(({ d }) => d.date.slice(5)), rows.map((r) => r[0]));
    got.forEach(({ o }, i) => {
      const [, b, e] = rows[i];
      assert.ok(Math.abs(Date.parse(o.tithi.start) - ist(b)) < 120_000, `${id} ${rows[i][0]} start ${o.tithi.start} vs ${b}`);
      assert.ok(Math.abs(Date.parse(o.tithi.end) - ist(e)) < 120_000, `${id} ${rows[i][0]} end ${o.tithi.end} vs ${e}`);
    });
  });
}
checkTable("sankashti", SANKASHTI);
checkTable("vinayaka", VINAYAKA);
checkTable("pradosh", PRADOSH);
checkTable("shivaratri", SHIVARATRI);
checkTable("kalashtami", KALASHTAMI);
checkTable("ekadashi", EKADASHI.map(([d, , b, e]) => [d, b, e]));

test("ekadashi names follow the lunar month (adhika: Padmini / Parama)", async () => {
  const { days } = await delhi2026();
  assert.deepEqual(kept(days, "ekadashi").map(({ o }) => o.name), EKADASHI.map((r) => `${r[1]} Ekadashi`));
});

test("kshaya Ekadashi (Yogini, Devutthana): Smartha the day it begins, Gauna/Vaishnava next day", async () => {
  const { days } = await delhi2026();
  const byDate = new Map(kept(days, "ekadashi").map(({ d, o }) => [d.date, o]));
  assert.equal(byDate.get("2026-07-10")?.alt?.date, "2026-07-11");
  assert.equal(byDate.get("2026-11-20")?.alt?.date, "2026-11-21");
});

test("observed date differs from the tithi date: both are given, both days carry it", async () => {
  const { days } = await delhi2026();
  // Sankashti 2026-06-03: Chaturthi begins 21:21, moon rises 22:04 → kept on the 3rd,
  // while the 4th is the day Chaturthi is current at sunrise.
  const d3 = days.find((d) => d.date === "2026-06-03")!;
  const d4 = days.find((d) => d.date === "2026-06-04")!;
  const s3 = d3.observances.find((o) => o.id === "sankashti") as CalObservance;
  assert.equal(s3.on, "observed");
  assert.equal(s3.tithiDate, "2026-06-04");
  assert.equal(s3.differs, true);
  const s4 = d4.observances.find((o) => o.id === "sankashti") as CalObservance;
  assert.equal(s4.on, "tithi");
  assert.equal(s4.observedOn, "2026-06-03");
});

test("Pradosh carries the weekday name (Soma, Shani…)", async () => {
  const { days } = await delhi2026();
  const p = kept(days, "pradosh");
  assert.equal(p.find(({ d }) => d.date === "2026-03-16")?.o.name, "Soma Pradosh");
  assert.equal(p.find(({ d }) => d.date === "2026-02-14")?.o.name, "Shani Pradosh");
});

test("a 31-day month computes in under 3 s", async () => {
  const { worstMs } = await delhi2026();
  assert.ok(worstMs < 3000, `worst month took ${worstMs} ms`);
});

test("day shape: tithi at sunrise, segments with start/end, sun/moon times", async () => {
  const r = await month(2026, 12, DELHI.lat, DELHI.lon, DELHI.tz);
  assert.equal(r.days.length, 31);
  assert.equal(r.days[0].date, "2026-12-01");
  assert.equal(r.days[0].weekday, 2); // Tuesday
  const d = r.days[0];
  // Kalashtami 2026-12-01: Krishna Ashtami 00:11 → 23:13, so Ashtami (23) at sunrise.
  assert.equal(d.tithi.num, 23);
  assert.equal(d.tithi.paksha, "krishna");
  assert.ok(d.tithis.length >= 1 && d.nakshatras.length >= 1 && d.yogas.length >= 1 && d.karanas.length >= 2);
  assert.ok(d.sunrise && d.sunset && Date.parse(d.sunrise) < Date.parse(d.sunset));
});

// Kalabhairav Jayanti 2026-12-01 is listed by Drik (purnimanta) as "Margashirsha,
// Krishna Ashtami"; the amanta month for the same Krishna paksha is Kartika
// (Kartika Shukla ran to Purnima on 2026-11-24, the next new moon is 2026-12-09).
test("purnimanta / amanta pair: 2026-12-01 is Margashirsha (purnimanta) = Kartika (amanta)", async () => {
  const r = await month(2026, 12, DELHI.lat, DELHI.lon, DELHI.tz, { system: "north" });
  assert.equal(r.days[0].masa.purnimanta, "Margashirsha");
  assert.equal(r.days[0].masa.amanta, "Kartika");
  assert.equal(r.days[0].regional.month, "Margashirsha");
});

// Drik's Kalashtami list: "June 8, 2026 Adhika Kalashtami — Jyeshtha, Krishna
// Ashtami". In an adhika lunation both pakshas carry the adhika name.
test("adhika month: 2026-06-08 is Adhika Jyeshtha in both reckonings", async () => {
  const r = await month(2026, 6, DELHI.lat, DELHI.lon, DELHI.tz, { system: "north" });
  const d = r.days[7];
  assert.equal(d.date, "2026-06-08");
  assert.equal(d.masa.adhika, true);
  assert.equal(d.masa.amanta, "Jyeshtha");
  assert.equal(d.masa.purnimanta, "Jyeshtha");
  assert.equal(d.regional.month, "Adhika Jyeshtha");
});

// https://www.drikpanchang.com/festivals/puthandu/tamil-newyear-date-time.html?year=2026
// "Puthandu on Tuesday, April 14, 2026", "Sankranti Moment on Puthandu - 09:39 AM",
// "Tamil Shaka Samvata 1948 Begins".
test("Tamil: Chithirai 1 is 2026-04-14, the day before is Panguni", async () => {
  const chennai = { lat: 13.0827, lon: 80.2707, tz: "Asia/Kolkata" };
  const r = await month(2026, 4, chennai.lat, chennai.lon, chennai.tz, { system: "tamil" });
  const d13 = r.days[12].regional, d14 = r.days[13].regional, d15 = r.days[14].regional;
  assert.equal(d13.month, "Panguni");
  assert.deepEqual([d14.month, d14.day], ["Chithirai", 1]);
  assert.deepEqual([d15.month, d15.day], ["Chithirai", 2]);
  assert.equal(d14.samvatsara, "Parabhava");
  assert.equal(d14.year, 1948);
});

// https://www.drikpanchang.com/malayalam/festivals/malayalam-newyear/malayalam-newyear-date.html?year=2026
// "Monday, August 17, 2026" … "Malayalam Kollavarsham 1202 Begins."
// https://www.drikpanchang.com/sankranti/simha-sankranti-date-time.html?year=2026
// "Sankranti Moment: 08:04 AM, Aug 17"
test("Malayalam: Chingam 1 is 2026-08-17 and Kollam 1202 begins", async () => {
  const kochi = { lat: 9.9312, lon: 76.2673, tz: "Asia/Kolkata" };
  const r = await month(2026, 8, kochi.lat, kochi.lon, kochi.tz, { system: "malayalam" });
  const d16 = r.days[15].regional, d17 = r.days[16].regional;
  assert.equal(d16.month, "Karkidakam");
  assert.equal(d16.year, 1201);
  assert.deepEqual([d17.month, d17.day, d17.era, d17.year], ["Chingam", 1, "Kollam", 1202]);
});

test("pure rules: pradosh picks the evening with the most Trayodashi in pradosh kaal", () => {
  const H = 3600_000, day = (i: number): KaalDay => ({
    date: `2026-01-0${i + 1}`, weekday: i, sunrise: i * 24 * H + 6 * H, sunset: i * 24 * H + 18 * H,
    nextSunrise: (i + 1) * 24 * H + 6 * H, moonrise: null,
  });
  const days = [0, 1, 2, 3].map(day);
  // Trayodashi from 19:00 on day 1 to 18:30 on day 2: 1h of day 1's pradosh (18:00–20:24), 0 of day 2's.
  const r = resolveObservance("pradosh", { num: 13, start: 24 * H + 19 * H, end: 48 * H + 18.5 * H }, days)!;
  assert.equal(r.observedOn, "2026-01-02");
  assert.equal(r.tithiDate, "2026-01-03");
});

test("pure rules: kalashtami moves to the previous day when Ashtami ends before pradosh + 1 ghati", () => {
  const H = 3600_000, day = (i: number): KaalDay => ({
    date: `2026-01-0${i + 1}`, weekday: i, sunrise: i * 24 * H + 6 * H, sunset: i * 24 * H + 18 * H,
    nextSunrise: (i + 1) * 24 * H + 6 * H, moonrise: null,
  });
  const days = [0, 1, 2, 3].map(day);
  const r = resolveObservance("kalashtami", { num: 23, start: 24 * H + 14 * H, end: 48 * H + 15 * H }, days)!;
  assert.equal(r.tithiDate, "2026-01-03");
  assert.equal(r.observedOn, "2026-01-02");
});

test("regional lunar names and eras", () => {
  const masa = { amantaId: 8, purnimantaId: 9, adhika: false, vikram: 2083, shaka: 1948, samvatsaraId: 40 };
  assert.equal(lunarRegional("north", masa).month, "Margashirsha");
  assert.equal(lunarRegional("telugu", masa).month, "Karthikam");
  assert.equal(lunarRegional("gujarati", masa).month, "Kartak");
  assert.deepEqual([lunarRegional("marathi", masa).era, lunarRegional("marathi", masa).year], ["Shalivahana Shaka", 1948]);
  assert.equal(lunarRegional("kannada", masa).samvatsara, "Parabhava");
  assert.equal(lunarRegional("north", { ...masa, adhika: true, purnimantaId: 8 }).month, "Adhika Kartika");
});

// Gujarati New Year (Bestu Varas), Kartika Shukla Pratipada, 2026-11-10, begins
// Vikram Samvat 2083 (https://deshgujarat.com/2026/11/10/bestu-varsh-gujarati-new-year-vikram-samvat-2083-begins-saal-mubarak-nutan-varsha-abhinandan-happy-new-year-gujarat/);
// so Ashwin 2026 is still 2082.
test("Gujarati Vikram Samvat turns at Kartika, not Chaitra", () => {
  assert.equal(gujaratiVikram(7, 2083), 2082); // Ashwin 2026
  assert.equal(gujaratiVikram(8, 2083), 2083); // Kartika 2026
  assert.equal(gujaratiVikram(1, 2084), 2083); // Chaitra 2027
});

test("solar regional: month index, Kollam and Tamil years", () => {
  assert.deepEqual(solarRegional("tamil", 0, 1, 2026), { system: "tamil", month: "Chithirai", day: 1, era: "Shaka", year: 1948, samvatsara: "Parabhava" });
  // Thai (Makara) 2027 still belongs to the Tamil year that began in April 2026.
  assert.equal(solarRegional("tamil", 9, 1, 2027).year, 1948);
  assert.equal(solarRegional("malayalam", 4, 1, 2026).year, 1202); // Chingam 2026
  assert.equal(solarRegional("malayalam", 5, 1, 2026).month, "Kanni");
  assert.equal(solarRegional("malayalam", 9, 1, 2027).year, 1202); // Makaram 2027
});

test("search: every Ekadashi of 2026 at Delhi, same days as the grid, fast", async () => {
  const t = Date.now();
  const hits = await search("ekadashi", "2026-01-01", 12, DELHI.lat, DELHI.lon, DELHI.tz);
  const ms = Date.now() - t;
  assert.deepEqual(hits.map((h) => h.date.slice(5)), EKADASHI.map((r) => r[0]));
  assert.equal(hits[0].name, "Shattila Ekadashi");
  assert.ok(hits[0].tithi && hits[0].weekday === 3);
  // ~0.4 s alone; the bound leaves room for a loaded machine running every
  // test file in parallel, and still catches the per-day full-panchang approach (tens of seconds)
  assert.ok(ms < 6000, `search took ${ms} ms`);
});

test("search: 'chaturthi' finds both Sankashti and Vinayaka; 'shivratri' spelling works", async () => {
  const ch = await search("chaturthi", "2026-01-01", 12, DELHI.lat, DELHI.lon, DELHI.tz);
  assert.equal(ch.filter((h) => h.id === "sankashti").length, 13);
  assert.equal(ch.filter((h) => h.id === "vinayaka").length, 12);
  const sh = await search("shivratri", "2026-01-01", 12, DELHI.lat, DELHI.lon, DELHI.tz);
  assert.deepEqual(sh.map((h) => h.date.slice(5)), SHIVARATRI.map((r) => r[0]));
});

test("search: festivals by name from the list passed in", async () => {
  const festivals = [{ id: "diwali-2026", name: "Diwali", date: "2026-11-08", about: null, muhurat: null }];
  const hits = await search("diwali", "2026-01-01", 12, DELHI.lat, DELHI.lon, DELHI.tz, { festivals });
  assert.deepEqual(hits.map((h) => [h.kind, h.date, h.name]), [["festival", "2026-11-08", "Diwali"]]);
});

// ---------------------------------------------------------------- API query parsing
import { parseMonthQuery, parseSearchQuery } from "@/lib/calendar/params";
const qs = (s: string) => new URLSearchParams(s);
const NOW = Date.parse("2026-12-31T20:00:00Z"); // already 2027-01-01 in India

test("month query: defaults to this month in the place's own zone, Hyderabad when no place", () => {
  const r = parseMonthQuery(qs(""), NOW);
  assert.ok(r.ok);
  assert.deepEqual(r.value, { year: 2027, month: 1, lat: 17.385, lon: 78.4867, tz: "Asia/Kolkata", system: "north" });
  const ny = parseMonthQuery(qs("lat=40.7&lon=-74&tz=America/New_York"), NOW);
  assert.ok(ny.ok && ny.value.year === 2026 && ny.value.month === 12);
});

test("month query: explicit values, unknown system falls back to north", () => {
  const r = parseMonthQuery(qs("year=2026&month=4&lat=13.08&lon=80.27&tz=Asia/Kolkata&system=tamil"), NOW);
  assert.ok(r.ok);
  assert.deepEqual(r.value, { year: 2026, month: 4, lat: 13.08, lon: 80.27, tz: "Asia/Kolkata", system: "tamil" });
  const x = parseMonthQuery(qs("year=2026&month=4&system=klingon"), NOW);
  assert.ok(x.ok && x.value.system === "north");
});

test("month query: bad input is refused, not computed", () => {
  for (const bad of ["month=13", "month=0", "year=1500", "year=abc", "lat=95&lon=10", "lat=10&lon=200", "lat=10", "tz=Mars/Base", "lat=x&lon=1"]) {
    assert.equal(parseMonthQuery(qs(bad), NOW).ok, false, bad);
  }
});

test("search query: needs a query; from defaults to today in tz; months clamped to 1–24", () => {
  assert.equal(parseSearchQuery(qs(""), NOW).ok, false);
  assert.equal(parseSearchQuery(qs(`q=${"a".repeat(81)}`), NOW).ok, false);
  const r = parseSearchQuery(qs("q=ekadashi"), NOW);
  assert.ok(r.ok);
  assert.equal(r.value.from, "2027-01-01");
  assert.equal(r.value.months, 12);
  assert.equal(r.value.q, "ekadashi");
  const m = parseSearchQuery(qs("q=ekadashi&months=99&from=2026-03-01"), NOW);
  assert.ok(m.ok && m.value.months === 24 && m.value.from === "2026-03-01");
  assert.equal(parseSearchQuery(qs("q=ekadashi&from=2026-02-30"), NOW).ok, false);
  assert.equal(parseSearchQuery(qs("q=ekadashi&from=tomorrow"), NOW).ok, false);
});

test("search: a festival that is also a computed observance is listed once", async () => {
  const festivals = [{ id: "nirjala-2026", name: "Nirjala Ekadashi", date: "2026-06-25", about: null, muhurat: null }];
  const hits = await search("ekadashi", "2026-06-01", 1, DELHI.lat, DELHI.lon, DELHI.tz, { festivals });
  assert.deepEqual(hits.map((h) => [h.date, h.name]), [["2026-06-11", "Parama Ekadashi"], ["2026-06-25", "Nirjala Ekadashi"]]);
});
