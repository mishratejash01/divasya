// The WhatsApp messages for a Gita verse, a festival, the day's panchang and
// japa progress. Each is built by a small pure function so the exact text a
// person sends is pinned here. shareToWhatsApp() adds the Divasya signature
// itself, so no builder may add it a second time.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gitaVerseText, festivalText, panchangText, japaText, malaRounds, shortAbout,
} from "@/lib/share-text";
import { whatsAppUrl } from "@/lib/share";

const noJunk = (s: string) => {
  assert.ok(!/undefined|null|NaN|\[object/.test(s), `junk in: ${s}`);
  assert.ok(!/Shared via Divasya/.test(s), "the signature is added by shareToWhatsApp, not the builder");
  assert.equal(s, s.trim());
  assert.ok(!/\n{3,}/.test(s), "no runs of blank lines");
};

test("gita verse: reference, Sanskrit, translation in English", () => {
  const s = gitaVerseText({
    chapter: 2, verse: 47,
    sanskrit: ["कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।", "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥"],
    translation: "You have a right to your actions alone, never to their fruits.",
    lang: "en",
  });
  assert.equal(s, [
    "Bhagavad Gita 2.47",
    "",
    "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।",
    "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥",
    "",
    "You have a right to your actions alone, never to their fruits.",
  ].join("\n"));
  noJunk(s);
});

test("gita verse in Hindi: Hindi heading; a verse with no translation keeps the Sanskrit only", () => {
  const s = gitaVerseText({ chapter: 18, verse: 66, sanskrit: ["सर्वधर्मान्परित्यज्य"], translation: "  ", lang: "hi" });
  assert.equal(s, "श्रीमद्भगवद्गीता 18.66\n\nसर्वधर्मान्परित्यज्य");
  noJunk(s);
});

test("festival: name, Devanagari name, date, short description, muhurat", () => {
  const s = festivalText({
    name: "Diwali", deva: "दीपावली", date: "2026-11-08",
    about: "The festival of lights. Lamps are lit to welcome Maa Lakshmi into every home.",
    muhurat: "6:10 PM to 8:05 PM", lang: "en",
  });
  assert.equal(s, [
    "Diwali (दीपावली)",
    "8 November 2026",
    "",
    "The festival of lights. Lamps are lit to welcome Maa Lakshmi into every home.",
    "",
    "Auspicious time: 6:10 PM to 8:05 PM",
  ].join("\n"));
  noJunk(s);
});

test("festival date never slips a day, whatever the device time zone", () => {
  // a date-only ISO string parsed as UTC midnight would show the previous day
  // west of Greenwich; the builder formats the calendar date as written
  assert.match(festivalText({ name: "Holi", date: "2027-03-22", lang: "en" }), /^Holi\n22 March 2027$/);
  assert.match(festivalText({ name: "होली", date: "2027-03-22", lang: "hi" }), /^होली\n22 मार्च 2027$/);
});

test("festival with only a name and date has no empty sections", () => {
  const s = festivalText({ name: "Ekadashi", date: "2026-12-20", about: null, deva: null, muhurat: null, lang: "en" });
  assert.equal(s, "Ekadashi\n20 December 2026");
  noJunk(s);
});

test("short description: whole sentences up to the limit, else a clean cut", () => {
  assert.equal(shortAbout("One. Two is longer. Three.", 20), "One. Two is longer.");
  const long = "word ".repeat(80).trim();
  const cut = shortAbout(long, 50);
  assert.ok(cut.length <= 51 && cut.endsWith("…") && !cut.includes("  "));
  assert.equal(shortAbout(null), "");
});

const day = {
  dateLabel: "2 December 2026", weekday: "Wednesday", place: "Hyderabad",
  tithi: { paksha: "krishna", name: "Navami", endsAt: "10:52 PM" },
  nakshatra: { name: "Purva Phalguni", endsAt: "8:55 AM" },
  yoga: { name: "Vishkambha", endsAt: "10:31 AM" },
  sunrise: "6:27 AM", sunset: "5:07 PM",
  rahuKaal: { from: "11:47 AM", to: "1:07 PM" },
};

test("panchang: date, place, the limbs with end times, sun and Rahu Kaal", () => {
  const s = panchangText({ ...day, lang: "en" });
  assert.equal(s, [
    "Panchang, 2 December 2026, Wednesday",
    "Hyderabad",
    "",
    "Lunar day: Krishna Navami until 10:52 PM",
    "Star: Purva Phalguni until 8:55 AM",
    "Yoga: Vishkambha until 10:31 AM",
    "Sunrise 6:27 AM, Sunset 5:07 PM",
    "Shadow time: 11:47 AM to 1:07 PM",
  ].join("\n"));
  noJunk(s);
});

test("panchang in Hindi, and a limb that runs past the day has no end time", () => {
  const s = panchangText({ ...day, nakshatra: { name: "Purva Phalguni", endsAt: null }, rahuKaal: null, lang: "hi" });
  assert.ok(s.startsWith("पंचांग, 2 December 2026, Wednesday\nHyderabad\n\nतिथि: कृष्ण Navami तक 10:52 PM"), s);
  assert.ok(s.includes("\nनक्षत्र: Purva Phalguni\n"));
  assert.ok(!s.includes("राहुकाल"));
  noJunk(s);
});

test("mala rounds count only completed malas of 108", () => {
  assert.equal(malaRounds(0), 0);
  assert.equal(malaRounds(107), 0);
  assert.equal(malaRounds(108), 1);
  assert.equal(malaRounds(250), 2);
  assert.equal(malaRounds(-5), 0);
  assert.equal(malaRounds(Number.NaN), 0);
});

test("japa progress: today, rounds, streak, lifetime in Indian digit grouping", () => {
  const s = japaText({ today: 216, streak: 12, lifetime: 108000, mantra: "Om Namah Shivaya", lang: "en" });
  assert.equal(s, [
    "My chanting today: 216 (2 rounds)",
    "Mantra: Om Namah Shivaya",
    "Streak: 12 days",
    "Lifetime: 1,08,000 chants",
  ].join("\n"));
  noJunk(s);
});

test("japa progress: singular forms, and nothing below a full mala", () => {
  assert.equal(
    japaText({ today: 108, streak: 1, lifetime: 108, lang: "en" }),
    "My chanting today: 108 (1 round)\nStreak: 1 day\nLifetime: 108 chants",
  );
  assert.equal(
    japaText({ today: 40, streak: 0, lifetime: 40, lang: "en" }),
    "My chanting today: 40\nLifetime: 40 chants",
  );
});

test("japa progress in Hindi", () => {
  const s = japaText({ today: 216, streak: 3, lifetime: 5000, mantra: "ॐ नमः शिवाय", lang: "hi" });
  assert.equal(s, "आज का जप: 216 (2 माला)\nमंत्र: ॐ नमः शिवाय\nलगातार: 3 दिन\nकुल जप: 5,000");
});

test("the built text survives the WhatsApp link intact", () => {
  const s = gitaVerseText({ chapter: 4, verse: 7, sanskrit: ["यदा यदा हि धर्मस्य"], translation: "Whenever righteousness declines & rises, I come.", lang: "en" });
  const back = decodeURIComponent(whatsAppUrl(s).replace("https://wa.me/?text=", ""));
  assert.ok(back.startsWith(s));
  assert.ok(back.endsWith("Shared via Divasya: https://divasya.life"));
});
