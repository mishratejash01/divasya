"use client";

// Shared vocabulary and helpers for the Panchang and Hindu Calendar screens.
// English mode uses plain English words only; Hindi mode uses pure Hindi.

import { useEffect, useState } from "react";

export type Lang = "en" | "hi";

/* ------------------------------------------------------------------ place */

export interface Place { lat: number; lon: number; tz: string; name: string; nameHi: string }

// The panchang API takes coordinates; geocoding is server-only, so the
// common cities are resolved here from the profile's "current location".
const CITIES: Record<string, Omit<Place, "tz">> = {
  hyderabad: { lat: 17.385, lon: 78.4867, name: "Hyderabad", nameHi: "हैदराबाद" },
  varanasi: { lat: 25.3176, lon: 82.9739, name: "Varanasi", nameHi: "वाराणसी" },
  banaras: { lat: 25.3176, lon: 82.9739, name: "Varanasi", nameHi: "वाराणसी" },
  kashi: { lat: 25.3176, lon: 82.9739, name: "Varanasi", nameHi: "वाराणसी" },
  delhi: { lat: 28.6139, lon: 77.209, name: "Delhi", nameHi: "दिल्ली" },
  "new delhi": { lat: 28.6139, lon: 77.209, name: "New Delhi", nameHi: "नई दिल्ली" },
  noida: { lat: 28.5355, lon: 77.391, name: "Noida", nameHi: "नोएडा" },
  gurgaon: { lat: 28.4595, lon: 77.0266, name: "Gurugram", nameHi: "गुरुग्राम" },
  gurugram: { lat: 28.4595, lon: 77.0266, name: "Gurugram", nameHi: "गुरुग्राम" },
  mumbai: { lat: 19.076, lon: 72.8777, name: "Mumbai", nameHi: "मुंबई" },
  pune: { lat: 18.5204, lon: 73.8567, name: "Pune", nameHi: "पुणे" },
  bengaluru: { lat: 12.9716, lon: 77.5946, name: "Bengaluru", nameHi: "बेंगलुरु" },
  bangalore: { lat: 12.9716, lon: 77.5946, name: "Bengaluru", nameHi: "बेंगलुरु" },
  chennai: { lat: 13.0827, lon: 80.2707, name: "Chennai", nameHi: "चेन्नई" },
  kolkata: { lat: 22.5726, lon: 88.3639, name: "Kolkata", nameHi: "कोलकाता" },
  jaipur: { lat: 26.9124, lon: 75.7873, name: "Jaipur", nameHi: "जयपुर" },
  lucknow: { lat: 26.8467, lon: 80.9462, name: "Lucknow", nameHi: "लखनऊ" },
  ahmedabad: { lat: 23.0225, lon: 72.5714, name: "Ahmedabad", nameHi: "अहमदाबाद" },
  surat: { lat: 21.1702, lon: 72.8311, name: "Surat", nameHi: "सूरत" },
  indore: { lat: 22.7196, lon: 75.8577, name: "Indore", nameHi: "इंदौर" },
  bhopal: { lat: 23.2599, lon: 77.4126, name: "Bhopal", nameHi: "भोपाल" },
  ujjain: { lat: 23.1765, lon: 75.7885, name: "Ujjain", nameHi: "उज्जैन" },
  patna: { lat: 25.5941, lon: 85.1376, name: "Patna", nameHi: "पटना" },
  prayagraj: { lat: 25.4358, lon: 81.8463, name: "Prayagraj", nameHi: "प्रयागराज" },
  allahabad: { lat: 25.4358, lon: 81.8463, name: "Prayagraj", nameHi: "प्रयागराज" },
  ayodhya: { lat: 26.7922, lon: 82.1998, name: "Ayodhya", nameHi: "अयोध्या" },
  mathura: { lat: 27.4924, lon: 77.6737, name: "Mathura", nameHi: "मथुरा" },
  vrindavan: { lat: 27.5650, lon: 77.6593, name: "Vrindavan", nameHi: "वृंदावन" },
  haridwar: { lat: 29.9457, lon: 78.1642, name: "Haridwar", nameHi: "हरिद्वार" },
  rishikesh: { lat: 30.0869, lon: 78.2676, name: "Rishikesh", nameHi: "ऋषिकेश" },
  dehradun: { lat: 30.3165, lon: 78.0322, name: "Dehradun", nameHi: "देहरादून" },
  chandigarh: { lat: 30.7333, lon: 76.7794, name: "Chandigarh", nameHi: "चंडीगढ़" },
  amritsar: { lat: 31.634, lon: 74.8723, name: "Amritsar", nameHi: "अमृतसर" },
  kanpur: { lat: 26.4499, lon: 80.3319, name: "Kanpur", nameHi: "कानपुर" },
  nagpur: { lat: 21.1458, lon: 79.0882, name: "Nagpur", nameHi: "नागपुर" },
  nashik: { lat: 19.9975, lon: 73.7898, name: "Nashik", nameHi: "नासिक" },
  vadodara: { lat: 22.3072, lon: 73.1812, name: "Vadodara", nameHi: "वडोदरा" },
  raipur: { lat: 21.2514, lon: 81.6296, name: "Raipur", nameHi: "रायपुर" },
  ranchi: { lat: 23.3441, lon: 85.3096, name: "Ranchi", nameHi: "रांची" },
  bhubaneswar: { lat: 20.2961, lon: 85.8245, name: "Bhubaneswar", nameHi: "भुवनेश्वर" },
  puri: { lat: 19.8135, lon: 85.8312, name: "Puri", nameHi: "पुरी" },
  guwahati: { lat: 26.1445, lon: 91.7362, name: "Guwahati", nameHi: "गुवाहाटी" },
  kochi: { lat: 9.9312, lon: 76.2673, name: "Kochi", nameHi: "कोच्चि" },
  thiruvananthapuram: { lat: 8.5241, lon: 76.9366, name: "Thiruvananthapuram", nameHi: "तिरुवनंतपुरम" },
  madurai: { lat: 9.9252, lon: 78.1198, name: "Madurai", nameHi: "मदुरै" },
  tirupati: { lat: 13.6288, lon: 79.4192, name: "Tirupati", nameHi: "तिरुपति" },
  visakhapatnam: { lat: 17.6868, lon: 83.2185, name: "Visakhapatnam", nameHi: "विशाखापत्तनम" },
  vijayawada: { lat: 16.5062, lon: 80.648, name: "Vijayawada", nameHi: "विजयवाड़ा" },
  mysuru: { lat: 12.2958, lon: 76.6394, name: "Mysuru", nameHi: "मैसूरु" },
  goa: { lat: 15.4909, lon: 73.8278, name: "Goa", nameHi: "गोवा" },
};

/** The profile's current location, or Hyderabad (the API's default) when it is unknown. */
export function resolvePlace(location: string | null | undefined): Place {
  const text = (location || "").toLowerCase();
  const parts = text.split(",").map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    if (CITIES[p]) return { ...CITIES[p], tz: "Asia/Kolkata" };
  }
  for (const key of Object.keys(CITIES)) {
    if (text.includes(key)) return { ...CITIES[key], tz: "Asia/Kolkata" };
  }
  return { ...CITIES.hyderabad, tz: "Asia/Kolkata" };
}

/* ------------------------------------------------------------------ the API */

export interface DayPanchang {
  date: string;
  precision: string;
  home: { vrat: string | null; dateLabel: string };
  vaara: { name_en: string; name_sa: string; name_hi: string };
  sun: { rise: string; set: string };
  moon: { rise: string; set: string };
  tithi: { num: number; name: string; paksha: string; endsAt: string | null };
  nakshatra: { index: number; name: string; endsAt: string | null };
  yoga: { index: number; name: string; nature: string; endsAt: string | null };
  karana: { name: string; isVishti: boolean; endsAt: string | null };
  masa: { amanta: string; purnimanta: string; isAdhika: boolean; paksha: string; ritu: number; ayana: string };
  samvat: { vikram: number; shaka: number; samvatsara: string };
  kaals: { code: string; from: string; to: string }[];
  muhurtas: { code: string; from: string; to: string }[];
  choghadiya: { name: string; good: boolean; night: boolean; from: string; to: string; active: boolean }[];
}

const dayCache = new Map<string, DayPanchang>();

export async function fetchDay(place: Place, moment?: Date): Promise<DayPanchang | null> {
  const q = `lat=${place.lat}&lon=${place.lon}&tz=${encodeURIComponent(place.tz)}${moment ? `&date=${encodeURIComponent(moment.toISOString())}` : ""}`;
  try {
    const r = await fetch(`/api/panchang?${q}`);
    const d = await r.json();
    return d && d.tithi ? (d as DayPanchang) : null;
  } catch {
    return null;
  }
}

/** A day's panchang from /api/panchang, cached per place and day. */
export function useDayPanchang(place: Place, moment: Date | null, key: string, live = false): DayPanchang | null {
  const cacheKey = `${place.lat},${place.lon}|${key}`;
  const [data, setData] = useState<DayPanchang | null>(() => dayCache.get(cacheKey) ?? null);
  useEffect(() => {
    let on = true;
    setData(dayCache.get(cacheKey) ?? null);
    const load = async () => {
      const d = await fetchDay(place, live ? undefined : moment ?? undefined);
      if (d) dayCache.set(cacheKey, d);
      if (on && d) setData(d);
    };
    load();
    // today's page keeps "now" current, as the old screen did
    const id = live ? window.setInterval(load, 120000) : 0;
    return () => { on = false; if (id) window.clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, live]);
  return data;
}

/** Minutes after midnight in the given zone, ticking every 30 seconds. */
export function useNowMinutes(tz: string): number {
  const read = () => {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return h * 60 + m;
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = window.setInterval(() => setNow(read()), 30000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tz]);
  return now;
}

/* ------------------------------------------------------------------ time */

/** "1:24 PM" → minutes after midnight (NaN when absent). */
export function toMin(t: string | null | undefined): number {
  const m = /(\d{1,2}):(\d{2})\s*([AaPp][Mm])/.exec(t || "");
  if (!m) return NaN;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + Number(m[2]);
}

/** Minutes → "1:24 PM" in English, "दोपहर 1:24" in Hindi. */
export function fmtMin(min: number, lang: Lang): string {
  if (!Number.isFinite(min)) return "";
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
  const h12 = h24 % 12 || 12;
  if (lang === "hi") {
    const part = h24 >= 4 && h24 < 12 ? "सुबह" : h24 >= 12 && h24 < 16 ? "दोपहर" : h24 >= 16 && h24 < 20 ? "शाम" : "रात";
    return `${part} ${h12}:${mm}`;
  }
  return `${h12}:${mm} ${h24 >= 12 ? "PM" : "AM"}`;
}

export const fmtT = (t: string | null | undefined, lang: Lang) => fmtMin(toMin(t), lang);

/* ------------------------------------------------------------------ words */

export const WEEKDAY: Record<Lang, string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  hi: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
};
export const MONTH: Record<Lang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
};

/** "Tuesday, 15 December" */
export function dayLabel(d: Date, lang: Lang): string {
  return `${WEEKDAY[lang][d.getDay()]}, ${d.getDate()} ${MONTH[lang][d.getMonth()]}`;
}

export const ord = (n: number) =>
  n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");

const TITHI_HI = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"];

/** Short lunar day: "6th waxing", "Full moon" / "शुक्ल षष्ठी". num is 1..30. */
export function tithiShort(num: number, lang: Lang): string {
  const waxing = num <= 15, p = waxing ? num : num - 15;
  if (lang === "hi") {
    if (num === 15) return "पूर्णिमा";
    if (num === 30) return "अमावस्या";
    return `${waxing ? "शुक्ल" : "कृष्ण"} ${TITHI_HI[p - 1]}`;
  }
  if (num === 15) return "Full moon";
  if (num === 30) return "New moon";
  return `${ord(p)} ${waxing ? "waxing" : "waning"}`;
}

/** Long lunar day: "6th day of the waxing moon". */
export function tithiLong(num: number, lang: Lang): string {
  const waxing = num <= 15, p = waxing ? num : num - 15;
  if (lang === "hi") {
    if (num === 15) return "पूर्णिमा";
    if (num === 30) return "अमावस्या";
    return `${waxing ? "शुक्ल पक्ष" : "कृष्ण पक्ष"} की ${TITHI_HI[p - 1]}`;
  }
  if (num === 15) return "Full moon day";
  if (num === 30) return "New moon day";
  return waxing ? `${ord(p)} day of the waxing moon` : `${ord(p)} day of the waning moon`;
}

/** What the lunar day turns into next: "the 7th day" / "सप्तमी". */
export function tithiNext(num: number, lang: Lang): string {
  const next = (num % 30) + 1;
  const waxing = num <= 15, p = waxing ? num : num - 15;
  if (lang === "hi") return tithiShort(next, "hi");
  if (num === 30) return "the 1st day of the waxing moon";
  if (num === 15) return "the 1st day of the waning moon";
  if (p === 14) return waxing ? "the full moon" : "the new moon";
  return `the ${ord(p + 1)} day`;
}

export const STAR: Record<Lang, string[]> = {
  en: ["Sheratan", "Musca", "Pleiades", "Aldebaran", "Meissa", "Betelgeuse", "Pollux", "Asellus", "Hydra", "Regulus", "Zosma", "Denebola", "Corvus", "Spica", "Arcturus", "Zubenelgenubi", "Dschubba", "Antares", "Shaula", "Kaus Media", "Nunki", "Altair", "Delphinus", "Sadachbia", "Markab", "Alpheratz", "Pisces"],
  hi: ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वा फाल्गुनी", "उत्तरा फाल्गुनी", "हस्त", "चित्रा", "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वा भाद्रपद", "उत्तरा भाद्रपद", "रेवती"],
};

export const YOGA: Record<Lang, string[]> = {
  en: ["Support", "Affection", "Long life", "Good fortune", "Splendour", "Caution", "Good deeds", "Steadiness", "Sharpness", "Knots", "Growth", "Constancy", "Setbacks", "Joy", "Strength", "Success", "Upheaval", "Comfort", "Obstacles", "Grace", "Accomplishment", "Achievement", "Auspicious", "Brightness", "Wisdom", "Leadership", "Discord"],
  hi: ["विष्कुम्भ", "प्रीति", "आयुष्मान", "सौभाग्य", "शोभन", "अतिगण्ड", "सुकर्मा", "धृति", "शूल", "गण्ड", "वृद्धि", "ध्रुव", "व्याघात", "हर्षण", "वज्र", "सिद्धि", "व्यतीपात", "वरीयान", "परिघ", "शिव", "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म", "इन्द्र", "वैधृति"],
};

const KARANA: Record<string, { en: string; hi: string }> = {
  bava: { en: "Fresh start", hi: "बव" },
  balava: { en: "Learning", hi: "बालव" },
  kaulava: { en: "Friendship", hi: "कौलव" },
  taitila: { en: "Comfort", hi: "तैतिल" },
  garaja: { en: "Hard work", hi: "गर" },
  gara: { en: "Hard work", hi: "गर" },
  vanija: { en: "Trade", hi: "वणिज" },
  vishti: { en: "Unsteady", hi: "विष्टि (भद्रा)" },
  bhadra: { en: "Unsteady", hi: "विष्टि (भद्रा)" },
  shakuni: { en: "Caution", hi: "शकुनि" },
  chatushpada: { en: "Patience", hi: "चतुष्पद" },
  naga: { en: "Rest", hi: "नाग" },
  kimstughna: { en: "Good deeds", hi: "किंस्तुघ्न" },
};
export function karanaWord(name: string | null | undefined, isVishti: boolean, lang: Lang): string {
  if (isVishti) return KARANA.vishti[lang];
  const k = (name || "").toLowerCase().replace(/[^a-z]/g, "");
  const hit = KARANA[k] ?? Object.entries(KARANA).find(([key]) => k.startsWith(key.slice(0, 4)))?.[1];
  return hit ? hit[lang] : "";
}

/** Choghadiya (from the engine's names) in plain English / Hindi. */
export const CHOG: Record<string, { en: string; hi: string }> = {
  Amrit: { en: "Nectar", hi: "अमृत" },
  Shubh: { en: "Auspicious", hi: "शुभ" },
  Labh: { en: "Gain", hi: "लाभ" },
  Char: { en: "Moving", hi: "चर" },
  Udveg: { en: "Anxious", hi: "उद्वेग" },
  Rog: { en: "Illness", hi: "रोग" },
  Kaal: { en: "Loss", hi: "काल" },
};
export const chogWord = (name: string, lang: Lang) => CHOG[name]?.[lang] ?? name;

/** The three day-parts to avoid, with their approved English names and artwork. */
export const AVOID: { code: string; en: string; hi: string; whyEn: string; whyHi: string; art: string }[] = [
  { code: "rahu_kaal", en: "Shadow time", hi: "राहुकाल", whyEn: "Starting anything new", whyHi: "कोई नया काम शुरू करना", art: "/home/ticker/rahu-kaal.webp" },
  { code: "yamaganda", en: "Setback time", hi: "यमगण्ड", whyEn: "Travel", whyHi: "यात्रा", art: "/panchang/yamaganda.webp" },
  { code: "gulika", en: "Delay time", hi: "गुलिक काल", whyEn: "Deals and signing", whyHi: "सौदे और हस्ताक्षर", art: "/panchang/gulika.webp" },
];

/** Blessed windows from the engine's muhurtas, in the order of the day. */
export const BLESSED: Record<string, { en: string; hi: string }> = {
  brahma: { en: "Pre-dawn", hi: "ब्रह्म मुहूर्त" },
  pratah_sandhya: { en: "Dawn", hi: "प्रातः संध्या" },
  abhijit: { en: "Midday victory", hi: "अभिजित मुहूर्त" },
  godhuli: { en: "Dusk", hi: "गोधूलि" },
};

const MASA_KEYS = [["chai"], ["vais", "vaik", "bais"], ["jyes", "jyai", "jesh", "jeth"], ["asha", "asad", "aadh"], ["shra", "sraw", "sava", "shav"], ["bhad"], ["ashw", "ashv", "asvi", "asho"], ["kart"], ["marg", "agha"], ["paus", "push", "posh"], ["magh"], ["phal", "falg"]];
export const MASA_HI = ["चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ़", "श्रावण", "भाद्रपद", "आश्विन", "कार्तिक", "मार्गशीर्ष", "पौष", "माघ", "फाल्गुन"];
const ORDINAL_WORD = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"];

/** 0-based month index (Chaitra = 0) from a romanized month name. */
export function masaIndex(name: string | null | undefined): number {
  const k = (name || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 4);
  return MASA_KEYS.findIndex((keys) => keys.some((x) => k.startsWith(x)));
}

/** "Ninth month" / "मार्गशीर्ष", with the extra (adhika) month marked. */
export function masaWord(name: string | null | undefined, adhika: boolean, lang: Lang): string {
  return masaWordAt(masaIndex(name), adhika, lang);
}

/** Same, from the 0-based month index (Chaitra = 0). */
export function masaWordAt(i: number, adhika: boolean, lang: Lang): string {
  if (i < 0 || i > 11) return "";
  if (lang === "hi") return `${adhika ? "अधिक " : ""}${MASA_HI[i]}`;
  return adhika ? `${ORDINAL_WORD[i]} month (extra month)` : `${ORDINAL_WORD[i]} month`;
}

export const RITU: Record<Lang, string[]> = {
  en: ["Spring", "Summer", "Monsoon", "Autumn", "Early winter", "Late winter"],
  hi: ["वसंत", "ग्रीष्म", "वर्षा", "शरद", "हेमंत", "शिशिर"],
};

export const ayanaWord = (ayana: string | null | undefined, lang: Lang) =>
  (ayana || "").startsWith("uttar") ? (lang === "hi" ? "उत्तरायण" : "Northward") : (lang === "hi" ? "दक्षिणायन" : "Southward");

/** Fast and festival days that follow the lunar day. tithiIdx is 0..29. */
export function lunarSpecial(tithiIdx: number, lang: Lang): { t: string; k: "fast" | "fest" } | null {
  const waxing = tithiIdx < 15, p = (tithiIdx % 15) + 1;
  const L = (en: string, hi: string) => (lang === "hi" ? hi : en);
  if (p === 11) return { t: L("Ekadashi fast", "एकादशी व्रत"), k: "fast" };
  if (tithiIdx === 14) return { t: L("Full moon", "पूर्णिमा"), k: "fest" };
  if (tithiIdx === 29) return { t: L("New moon", "अमावस्या"), k: "fest" };
  if (p === 13) return { t: L("Pradosh fast", "प्रदोष व्रत"), k: "fast" };
  if (!waxing && p === 4) return { t: L("Sankashti Chaturthi", "संकष्टी चतुर्थी"), k: "fast" };
  return null;
}

/** The engine's day-fast label (home.vrat) in the screen's language. */
export function vratWord(v: string | null | undefined, lang: Lang): string | null {
  if (!v) return null;
  const MAP: Record<string, { en: string; hi: string }> = {
    "Sankashti Chaturthi": { en: "Sankashti Chaturthi", hi: "संकष्टी चतुर्थी" },
    Ekadashi: { en: "Ekadashi fast", hi: "एकादशी व्रत" },
    "Pradosh Vrat": { en: "Pradosh fast", hi: "प्रदोष व्रत" },
    "Purnima Vrat": { en: "Full moon fast", hi: "पूर्णिमा व्रत" },
    Amavasya: { en: "New moon", hi: "अमावस्या" },
  };
  return MAP[v]?.[lang] ?? (lang === "en" ? v : null);
}
