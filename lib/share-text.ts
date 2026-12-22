// ============================================================================
//  DIVASYA · The text of what people share to WhatsApp
//
//  A Gita verse, a festival, the day's panchang and japa progress, each built
//  by a pure function (tested in tests/share.test.ts). The text is the one the
//  person sends, so it is written in their content language here: the DOM
//  translator never sees it. shareToWhatsApp() (lib/share.ts) adds the Divasya
//  signature, so nothing here adds it.
// ============================================================================

export type ShareLang = "en" | "hi";

/**
 * Lines joined with newlines. A missing part (null, undefined, false) is
 * dropped; "" is a deliberate blank line, and runs of them collapse to one.
 */
function lines(parts: (string | null | undefined | false)[]): string {
  return parts
    .filter((p): p is string => typeof p === "string")
    .map((p) => p.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const clean = (s: string | null | undefined) => (s ?? "").trim();

/* ---------------------------------------------------------------- Gita */

export function gitaVerseText(v: {
  chapter: number;
  verse: number;
  sanskrit: string[];
  translation: string | null | undefined;
  lang: ShareLang;
}): string {
  const head = v.lang === "hi" ? `श्रीमद्भगवद्गीता ${v.chapter}.${v.verse}` : `Bhagavad Gita ${v.chapter}.${v.verse}`;
  const shlok = v.sanskrit.map((l) => l.trim()).filter(Boolean).join("\n");
  return lines([head, "", shlok, "", clean(v.translation)]);
}

/* ---------------------------------------------------------------- festivals */

/**
 * A festival date ("2026-11-08") as written on the calendar. Parsed as parts
 * and formatted in UTC: new Date("2026-11-08") is UTC midnight, which a phone
 * west of Greenwich would show as the 7th.
 */
export function festivalDate(iso: string, lang: ShareLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

/** Whole sentences up to `max` characters; failing that, a cut at a word. */
export function shortAbout(text: string | null | undefined, max = 220): string {
  const t = clean(text).replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const sentences = t.match(/[^.!?।]+[.!?।]+/g) ?? [];
  let out = "";
  for (const s of sentences) {
    const next = (out + " " + s.trim()).trim();
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const cut = t.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).trim()}…`;
}

export function festivalText(f: {
  name: string;
  date: string;
  deva?: string | null;
  about?: string | null;
  muhurat?: string | null;
  lang: ShareLang;
}): string {
  const name = clean(f.name);
  const deva = clean(f.deva);
  const title = deva && deva !== name ? `${name} (${deva})` : name;
  const about = shortAbout(f.about);
  const muhurat = clean(f.muhurat);
  return lines([
    title,
    festivalDate(f.date, f.lang),
    about ? "" : null,
    about || null,
    muhurat ? "" : null,
    muhurat ? `${f.lang === "hi" ? "मुहूर्त" : "Auspicious time"}: ${muhurat}` : null,
  ]);
}

/* ---------------------------------------------------------------- panchang */

export function panchangText(p: {
  dateLabel: string;
  weekday: string;
  place: string;
  tithi: { paksha: string; name: string; endsAt: string | null };
  nakshatra: { name: string; endsAt: string | null };
  yoga: { name: string; endsAt: string | null };
  sunrise: string;
  sunset: string;
  rahuKaal: { from: string; to: string } | null;
  lang: ShareLang;
}): string {
  const hi = p.lang === "hi";
  const L = hi
    ? { title: "पंचांग", tithi: "तिथि", nak: "नक्षत्र", yoga: "योग", rise: "सूर्योदय", set: "सूर्यास्त", rahu: "राहुकाल", till: "तक", to: "से" }
    : { title: "Panchang", tithi: "Lunar day", nak: "Star", yoga: "Yoga", rise: "Sunrise", set: "Sunset", rahu: "Shadow time", till: "until", to: "to" };
  const paksha = p.tithi.paksha === "shukla" ? (hi ? "शुक्ल" : "Shukla") : (hi ? "कृष्ण" : "Krishna");
  const limb = (label: string, value: string, endsAt: string | null) =>
    `${label}: ${value}${endsAt ? ` ${L.till} ${endsAt}` : ""}`;
  return lines([
    `${L.title}, ${clean(p.dateLabel)}${p.weekday ? `, ${clean(p.weekday)}` : ""}`,
    clean(p.place),
    "",
    limb(L.tithi, `${paksha} ${p.tithi.name}`, p.tithi.endsAt),
    limb(L.nak, p.nakshatra.name, p.nakshatra.endsAt),
    limb(L.yoga, p.yoga.name, p.yoga.endsAt),
    `${L.rise} ${p.sunrise}, ${L.set} ${p.sunset}`,
    p.rahuKaal && `${L.rahu}: ${p.rahuKaal.from} ${L.to} ${p.rahuKaal.to}`,
  ]);
}

/* ---------------------------------------------------------------- japa */

/** Completed malas of 108 in a count. */
export function malaRounds(count: number, size = 108): number {
  return Number.isFinite(count) && count > 0 ? Math.floor(count / size) : 0;
}

const inr = (n: number) => Math.max(0, Math.round(n || 0)).toLocaleString("en-IN");

export function japaText(j: {
  today: number;
  streak: number;
  lifetime: number;
  mantra?: string | null;
  lang: ShareLang;
}): string {
  const rounds = malaRounds(j.today);
  const mantra = clean(j.mantra);
  if (j.lang === "hi") {
    return lines([
      `आज का जप: ${inr(j.today)}${rounds ? ` (${rounds} माला)` : ""}`,
      mantra ? `मंत्र: ${mantra}` : null,
      j.streak > 0 && `लगातार: ${j.streak} दिन`,
      `कुल जप: ${inr(j.lifetime)}`,
    ]);
  }
  return lines([
    `My chanting today: ${inr(j.today)}${rounds ? ` (${rounds} ${rounds === 1 ? "round" : "rounds"})` : ""}`,
    mantra ? `Mantra: ${mantra}` : null,
    j.streak > 0 && `Streak: ${j.streak} ${j.streak === 1 ? "day" : "days"}`,
    `Lifetime: ${inr(j.lifetime)} chants`,
  ]);
}
