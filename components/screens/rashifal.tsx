"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { ArrowRight, CaretLeft, ShareNetwork } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { rashiLabel } from "@/lib/astro";
import { langInfo, type AppLang } from "@/lib/i18n/langs";
import { isPeriod, parseRashi, periodWindow, rangeLabel, type Period } from "@/lib/rashifal";
import { richParagraphs } from "@/lib/explain";
import s from "./rashifal.module.css";

type Lang = "en" | "hi";
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const SIGNS: { en: string; hi: string; sa: string; art: string }[] = [
  { en: "Aries", hi: "मेष", sa: "mesha", art: "mesha" },
  { en: "Taurus", hi: "वृषभ", sa: "vrishabha", art: "vrishabha" },
  { en: "Gemini", hi: "मिथुन", sa: "mithuna", art: "mithuna" },
  { en: "Cancer", hi: "कर्क", sa: "karka", art: "karka" },
  { en: "Leo", hi: "सिंह", sa: "simha", art: "simha" },
  { en: "Virgo", hi: "कन्या", sa: "kanya", art: "kanya" },
  { en: "Libra", hi: "तुला", sa: "tula", art: "tula" },
  { en: "Scorpio", hi: "वृश्चिक", sa: "vrishchika", art: "vrishchika" },
  { en: "Sagittarius", hi: "धनु", sa: "dhanu", art: "dhanu" },
  { en: "Capricorn", hi: "मकर", sa: "makara", art: "makara" },
  { en: "Aquarius", hi: "कुंभ", sa: "kumbha", art: "kumbha" },
  { en: "Pisces", hi: "मीन", sa: "meena", art: "meena" },
];

const T = {
  en: {
    title: "Horoscope", back: "Back", share: "Share", you: "You", yourMoon: "Your Moon sign", yourSign: "Your sign",
    loading: "Reading the sky for this period", failed: "This reading is not ready yet.", retry: "Try again",
    colour: "Lucky colour", number: "Lucky number", family: "Share with family",
    ask: { daily: "Ask Jyotishi about your day", weekly: "Ask Jyotishi about your week", monthly: "Ask Jyotishi about your month", yearly: "Ask Jyotishi about your year" } as Record<Period, string>,
    periods: { daily: "Today", weekly: "This week", monthly: "This month", yearly: "This year" } as Record<Period, string>,
    periodsLabel: "Period",
    shareHead: (sign: string, date: string) => `${sign} horoscope for ${date}`,
  },
  hi: {
    title: "राशिफल", back: "वापस", share: "साझा करें", you: "आप", yourMoon: "आपकी चंद्र राशि", yourSign: "आपकी राशि",
    loading: "राशिफल तैयार हो रहा है", failed: "यह राशिफल अभी तैयार नहीं है।", retry: "फिर से कोशिश करें",
    colour: "शुभ रंग", number: "शुभ अंक", family: "परिवार के साथ साझा करें",
    ask: { daily: "ज्योतिषी से अपने दिन के बारे में पूछें", weekly: "ज्योतिषी से अपने सप्ताह के बारे में पूछें", monthly: "ज्योतिषी से अपने महीने के बारे में पूछें", yearly: "ज्योतिषी से अपने वर्ष के बारे में पूछें" } as Record<Period, string>,
    periods: { daily: "आज", weekly: "इस सप्ताह", monthly: "इस महीने", yearly: "इस वर्ष" } as Record<Period, string>,
    periodsLabel: "अवधि",
    shareHead: (sign: string, date: string) => `${sign} राशिफल, ${date}`,
  },
};

const PERIOD_ORDER: Period[] = ["daily", "weekly", "monthly", "yearly"];

/* ---------------------------------------------------------------- lucky colour + number */

// colour words the reading may end with, longest first so "sea green" wins over "green"
const COLOURS: { k: string; hex: string; hi: string }[] = [
  { k: "sea green", hex: "#2E8B74", hi: "समुद्री हरा" }, { k: "emerald green", hex: "#10B981", hi: "पन्ना हरा" },
  { k: "olive green", hex: "#6B7A2A", hi: "जैतूनी हरा" }, { k: "light green", hex: "#86EFAC", hi: "हल्का हरा" },
  { k: "dark green", hex: "#166534", hi: "गहरा हरा" }, { k: "sky blue", hex: "#38BDF8", hi: "आसमानी" },
  { k: "navy blue", hex: "#1E3A8A", hi: "गहरा नीला" }, { k: "royal blue", hex: "#4169E1", hi: "शाही नीला" },
  { k: "light blue", hex: "#93C5FD", hi: "हल्का नीला" }, { k: "dark blue", hex: "#1E3A8A", hi: "गहरा नीला" },
  { k: "deep blue", hex: "#1E40AF", hi: "गहरा नीला" }, { k: "baby pink", hex: "#F9A8D4", hi: "हल्का गुलाबी" },
  { k: "rose pink", hex: "#F472B6", hi: "गुलाबी" }, { k: "deep red", hex: "#B91C1C", hi: "गहरा लाल" },
  { k: "off white", hex: "#F7F3EA", hi: "हल्का सफ़ेद" }, { k: "turquoise", hex: "#2DD4BF", hi: "फ़िरोज़ी" },
  { k: "lavender", hex: "#A78BFA", hi: "लैवेंडर" }, { k: "saffron", hex: "#F26B0F", hi: "केसरिया" },
  { k: "crimson", hex: "#B91C1C", hi: "गहरा लाल" }, { k: "magenta", hex: "#C026D3", hi: "मैजेंटा" },
  { k: "emerald", hex: "#10B981", hi: "पन्ना हरा" }, { k: "maroon", hex: "#7F1D1D", hi: "मैरून" },
  { k: "orange", hex: "#F97316", hi: "नारंगी" }, { k: "yellow", hex: "#FACC15", hi: "पीला" },
  { k: "golden", hex: "#D4A017", hi: "सुनहरा" }, { k: "gold", hex: "#D4A017", hi: "सुनहरा" },
  { k: "silver", hex: "#C0C0C8", hi: "चाँदी" }, { k: "cream", hex: "#F3E3C3", hi: "क्रीम" },
  { k: "ivory", hex: "#FFF8E7", hi: "हाथीदाँत सफ़ेद" }, { k: "beige", hex: "#E8D9B5", hi: "बेज" },
  { k: "white", hex: "#FFFFFF", hi: "सफ़ेद" }, { k: "black", hex: "#111111", hi: "काला" },
  { k: "green", hex: "#16A34A", hi: "हरा" }, { k: "teal", hex: "#0F766E", hi: "टील" },
  { k: "indigo", hex: "#4F46E5", hi: "जामुनी" }, { k: "violet", hex: "#7C3AED", hi: "बैंगनी" },
  { k: "purple", hex: "#7E22CE", hi: "बैंगनी" }, { k: "blue", hex: "#2563EB", hi: "नीला" },
  { k: "pink", hex: "#EC4899", hi: "गुलाबी" }, { k: "peach", hex: "#FDBA8C", hi: "आड़ू" },
  { k: "coral", hex: "#F87171", hi: "मूंगा" }, { k: "brown", hex: "#92400E", hi: "भूरा" },
  { k: "red", hex: "#DC2626", hi: "लाल" },
];
const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

type Reading = { body: string; colour: (typeof COLOURS)[number] | null; colourLabel: string; number: number | null };

/** Pull the lucky colour and number out of the reading's closing sentence into their own tiles. */
function splitReading(text: string): Reading {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const lucky = sentences.filter((x) => /lucky/i.test(x));
  const luckyText = lucky.join(" ").toLowerCase();
  let colour: Reading["colour"] = null;
  let colourLabel = "";
  if (luckyText) {
    for (const c of COLOURS) {
      const re = new RegExp(`\\b${c.k}\\b`, "i");
      if (re.test(luckyText)) { colour = c; colourLabel = c.k.charAt(0).toUpperCase() + c.k.slice(1); break; }
    }
  }
  let number: number | null = null;
  const after = /number[^0-9a-z]*(?:is|of|:|be)?\s*(?:the\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.exec(luckyText);
  const any = /\b(\d{1,2})\b/.exec(luckyText);
  const raw = after?.[1] ?? any?.[1];
  if (raw) number = /^\d+$/.test(raw) ? Number(raw) : NUM_WORDS[raw.toLowerCase()] ?? null;
  const body = colour || number != null
    ? sentences.filter((x) => !/lucky/i.test(x)).join("").trim()
    : text.trim();
  return { body: body || text.trim(), colour, colourLabel, number };
}

/* ---------------------------------------------------------------- data */

interface Fetched {
  rashi: string; period: Period; key: string; lang: AppLang; content: string;
  range: { from: string; to: string };
}

// Readings already fetched this session: flipping back to a period or a sign
// shows it at once instead of asking the server again.
const readings = new Map<string, Fetched>();

/** The written reading for a sign and period, in the reader's language, from /api/rashifal. */
function useReading(signIndex: number, period: Period, lang: AppLang) {
  const key = `${signIndex}|${period}|${lang}`;
  const [state, setState] = useState<{ key: string; reading: Fetched | null; done: boolean }>(() => ({
    key, reading: readings.get(key) ?? null, done: readings.has(key),
  }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const cached = readings.get(key);
    if (cached) { setState({ key, reading: cached, done: true }); return; }
    setState({ key, reading: null, done: false });
    const ac = new AbortController();
    const q = new URLSearchParams({ rashi: String(signIndex), period, lang });
    fetch(`/api/rashifal?${q}`, { signal: ac.signal })
      .then(async (r) => {
        const d = (await r.json().catch(() => null)) as Fetched | null;
        if (!r.ok || !d?.content) throw new Error("unavailable");
        readings.set(key, d);
        setState({ key, reading: d, done: true });
      })
      .catch(() => { if (!ac.signal.aborted) setState({ key, reading: null, done: true }); });
    return () => ac.abort();
  }, [key, signIndex, period, lang, attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const current = state.key === key ? state : { key, reading: null, done: false };
  return { reading: current.reading, done: current.done, retry };
}

// romanized spellings seen in profiles and charts, per sign
const ALIASES: string[][] = [
  ["mesha", "mesh"], ["vrishabha", "vrishabh", "vrushabh", "vrisabh"], ["mithuna", "mithun"], ["karka", "kark"],
  ["simha", "simh", "sinh"], ["kanya"], ["tula"], ["vrishchika", "vrishchik", "vrischik", "vrushchik", "vruschik"],
  ["dhanu", "dhanus"], ["makara", "makar"], ["kumbha", "kumbh"], ["meena", "meen", "mina"],
];

/** The user's sign index from the profile's rashi (English, Sanskrit or Hindi), or -1. */
function signIndexOf(label: string): number {
  const l = label.toLowerCase();
  const byEn = SIGNS.findIndex((x) => l.includes(x.en.toLowerCase()));
  if (byEn >= 0) return byEn;
  const words = l.split(/[^a-z]+/).filter(Boolean);
  const bySa = ALIASES.findIndex((a) => words.some((w) => a.includes(w)));
  if (bySa >= 0) return bySa;
  return SIGNS.findIndex((x) => label.includes(x.hi));
}

/* ---------------------------------------------------------------- screen */

export function RashifalScreen() {
  const { back, haptic, profile, lang, uiLang, go, screen } = useApp();
  const L: Lang = lang === "hi" ? "hi" : "en";
  const t = T[L];
  const locale = langInfo(uiLang).bcp47;

  const you = useMemo(() => {
    if (!profile || (!profile.rashi && !profile.dob)) return -1;
    const stored = parseRashi(profile.rashi);
    return stored ?? signIndexOf(rashiLabel(profile));
  }, [profile]);
  const moonSign = !!profile?.rashi;
  const order = useMemo(() => (you >= 0 ? [you, ...SIGNS.map((_, i) => i).filter((i) => i !== you)] : SIGNS.map((_, i) => i)), [you]);
  // another screen may open a given sign and period
  const asked = screen.params?.rashi == null ? null : parseRashi(String(screen.params.rashi));
  const [cur, setCur] = useState(() => asked ?? (you >= 0 ? you : 0));
  useEffect(() => { if (asked == null && you >= 0) setCur(you); }, [you, asked]);
  const askedPeriod = screen.params?.period;
  const [period, setPeriod] = useState<Period>(() => (isPeriod(askedPeriod) ? askedPeriod : "daily"));

  const sign = SIGNS[cur];
  const { reading: fetched, done, retry } = useReading(cur, period, uiLang);
  const text = fetched?.content ?? null;
  // lucky colour and number tiles: only the English daily reading names them
  const reading = useMemo(() => {
    if (!text) return null;
    if (period === "daily" && uiLang === "en") return splitReading(text);
    return { body: text, colour: null, colourLabel: "", number: null } as Reading;
  }, [text, period, uiLang]);

  // the range shows at once from this phone's clock; the server's wins once it answers
  const w = periodWindow(period, new Date());
  const date = rangeLabel(period, fetched?.range.from ?? w.from, fetched?.range.to ?? w.to, locale);
  const signName = L === "hi" ? sign.hi : sign.en;
  const pickPeriod = (p: Period) => { if (p === period) return; haptic(6); setPeriod(p); };

  const stripRef = useRef<HTMLDivElement>(null);
  const show = (i: number) => {
    haptic(8);
    setCur(i);
    const btn = stripRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  // swipe the big sign to move to the next or previous one
  const touchX = useRef<number | null>(null);
  const onTouchEnd = (e: TouchEvent) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 50) return;
    const k = order.indexOf(cur) + (dx < 0 ? 1 : -1);
    if (k >= 0 && k < order.length) show(order[k]);
  };

  const shareText = () => {
    const head = t.shareHead(signName, date);
    // WhatsApp marks bold with single stars
    return text ? `${head}\n\n${text.replace(/\*\*(.+?)\*\*/g, "*$1*")}` : head;
  };
  const shareWhatsApp = () => {
    haptic(8);
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, "_blank");
  };
  const shareAny = async () => {
    haptic(8);
    try {
      if (navigator.share) { await navigator.share({ title: t.title, text: shareText() }); return; }
    } catch { return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, "_blank");
  };

  return (
    <div className={s.page} data-i18n-new>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={t.back}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{t.title}</div>
        <button className={s.ic} onClick={shareAny} aria-label={t.share}><ShareNetwork size={20} /></button>
      </div>

      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        <div className={cx(s.signs, "no-scrollbar")} ref={stripRef}>
          {order.map((i) => (
            <button key={i} data-i={i} className={cx(s.sign, i === cur && s.signOn)} onClick={() => show(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/rashi/${SIGNS[i].art}.webp`} alt="" />
              <span>{i === you ? t.you : L === "hi" ? SIGNS[i].hi : SIGNS[i].en}</span>
            </button>
          ))}
        </div>

        <section
          className={s.hero}
          key={`hero-${cur}`}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={onTouchEnd}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/rashi/${sign.art}.webp`} alt="" />
          <span className={s.date} translate="no">{date}</span>
          <b className={s.name}>{signName}</b>
          {cur === you && <span className={s.you}>{moonSign ? t.yourMoon : t.yourSign}</span>}
        </section>

        <div className={cx(s.periods, "no-scrollbar")} role="tablist" aria-label={t.periodsLabel}>
          {PERIOD_ORDER.map((p) => (
            <button key={p} role="tab" aria-selected={p === period} className={cx(s.period, p === period && s.periodOn)} onClick={() => pickPeriod(p)}>
              {t.periods[p]}
            </button>
          ))}
        </div>

        {reading ? (
          <div className={s.read} key={`read-${cur}-${period}`} translate="no" lang={langInfo(fetched?.lang ?? uiLang).bcp47}>
            {richParagraphs(reading.body).map((para, i) => (
              <p key={i}>
                {para.map((part, j) => (part.bold ? <b key={j}>{part.text}</b> : <span key={j}>{part.text}</span>))}
              </p>
            ))}
          </div>
        ) : done ? (
          <div className={s.note}>
            <p>{t.failed}</p>
            <button className={s.retry} onClick={() => { haptic(8); retry(); }}>{t.retry}</button>
          </div>
        ) : (
          <p className={s.note}>{t.loading}</p>
        )}

        {reading && (reading.colour || reading.number != null) && (
          <div className={s.lucky}>
            {reading.colour && (
              <div className={s.tile}>
                <span className={s.tag}>{t.colour}</span>
                <div className={s.colour}>
                  <i style={{ background: reading.colour.hex }} />
                  <b>{L === "hi" ? reading.colour.hi : reading.colourLabel}</b>
                </div>
              </div>
            )}
            {reading.number != null && (
              <div className={s.tile}>
                <span className={s.tag}>{t.number}</span>
                <b className={s.num}>{reading.number}</b>
              </div>
            )}
          </div>
        )}

        <button className={s.ask} onClick={() => { haptic(8); go("ai", { mode: "jyotishi" }); }}>
          <span>{t.ask[period]}</span>
          <em><ArrowRight size={15} weight="bold" /></em>
        </button>
        <button className={s.share} onClick={shareWhatsApp}>
          <img src="/brand/whatsapp.svg" alt="" aria-hidden width={22} height={22} style={{ flex: "none" }} />{t.family}
        </button>

        <div className={s.foot} />
      </div>
    </div>
  );
}
