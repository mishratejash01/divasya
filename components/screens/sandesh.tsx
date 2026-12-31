"use client";

// Today's message: one parchment card (deity, verse, its meaning, a line for
// the day) that is exactly what gets shared or saved as an image, then the
// day's lunar day and the person's moon sign and birth star.

import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { CaretLeft, CheckCircle, CircleHalf, DownloadSimple, MoonStars, StarFour } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { deityById } from "@/lib/demo";
import { rashiLabel } from "@/lib/astro";
import { parseRashi } from "@/lib/rashifal";
import { getShlokaOfDay, getDailyHoroscope, tr, type Shloka } from "@/lib/catalog";
import { useFullPanchang } from "@/lib/use-panchang";
import { SIGN } from "../kundli/astro-text";
import { NAKSHATRAS_SA, nakName } from "../kundli/kundli-text";
import { serif } from "../fonts/serif";
import s from "./sandesh.module.css";

type Lang = "en" | "hi";
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const ORD_EN = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth"];
const TITHI_HI = ["", "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"];

const T = {
  en: {
    title: "Today's message", back: "Back", share: "Share on WhatsApp", save: "Save as image", saved: "Saved to your photos",
    yourDay: "Your day", lunarDay: "Lunar day", moonSign: "Your moon sign", birthStar: "Your birth star",
    dayFallback: "May your day be calm and your mind clear.",
    fullMoon: "Full moon", newMoon: "New moon",
    lunar: (n: number, waxing: boolean) => (waxing ? `${ORD_EN[n]} day of the bright fortnight` : `${ORD_EN[n]} day of the dark fortnight`),
    shareHead: (date: string) => `Today's message, ${date}`, shareFoot: "Shared from Divasya",
  },
  hi: {
    title: "आज का संदेश", back: "वापस", share: "WhatsApp पर साझा करें", save: "चित्र के रूप में सहेजें", saved: "आपकी तस्वीरों में सहेजा गया",
    yourDay: "आपका दिन", lunarDay: "तिथि", moonSign: "आपकी चंद्र राशि", birthStar: "आपका जन्म नक्षत्र",
    dayFallback: "आपका दिन शांत रहे और मन निर्मल।",
    fullMoon: "पूर्णिमा", newMoon: "अमावस्या",
    lunar: (n: number, waxing: boolean) => `${waxing ? "शुक्ल" : "कृष्ण"} पक्ष की ${TITHI_HI[n]}`,
    shareHead: (date: string) => `आज का संदेश, ${date}`, shareFoot: "Divasya से साझा किया गया",
  },
};

/** The tithi in plain words: "Fourteenth day of the bright fortnight", "Full moon", "New moon". */
function lunarDay(t: { num: number; paksha?: string | null }, L: Lang): string {
  const waxing = t.num > 15 ? false : !/krishna/i.test(t.paksha ?? "");
  const n = t.num > 15 ? t.num - 15 : t.num;
  if (n === 15) return waxing ? T[L].fullMoon : T[L].newMoon;
  if (n < 1 || n > 14) return "";
  return T[L].lunar(n, waxing);
}

/** "Tuesday, 22 December" */
function dateLine(d: Date, L: Lang): string {
  const loc = L === "hi" ? "hi-IN" : "en-GB";
  const wd = d.toLocaleDateString(loc, { weekday: "long" });
  const dm = d.toLocaleDateString(loc, { day: "numeric", month: "long" });
  return `${wd}, ${dm}`;
}

/** The first sentence of the day's horoscope. */
function firstSentence(text: string | null): string | null {
  const t = (text ?? "").trim();
  if (!t) return null;
  const m = /^[\s\S]*?[.!?।](?=\s|$)/.exec(t);
  return (m ? m[0] : t).trim();
}

function nakshatraName(raw: string | null | undefined, L: Lang): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const i = NAKSHATRAS_SA.findIndex((n) => n.toLowerCase() === v.toLowerCase());
  return i >= 0 ? nakName(NAKSHATRAS_SA[i], L) : v;
}

export function SandeshScreen() {
  const { back, deityId, haptic, profile, lang, uiLang } = useApp();
  const L: Lang = lang === "hi" ? "hi" : "en";
  const t = T[L];
  const deity = deityById(deityId);
  const card = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(0);

  const rashi = rashiLabel(profile || { rashi: null, dob: null });
  const { data: pg } = useFullPanchang();
  const [shloka, setShloka] = useState<Shloka | null>(null);
  useEffect(() => { getShlokaOfDay().then(setShloka); }, []);
  const [horo, setHoro] = useState<string | null>(null);
  useEffect(() => {
    // in the reader's language: a language switch fetches that language's reading
    let on = true;
    setHoro(null);
    getDailyHoroscope(rashi.split(" ")[0], uiLang).then((h) => { if (on) setHoro(h); });
    return () => { on = false; };
  }, [rashi, uiLang]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(0), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  const today = new Date();
  const date = dateLine(today, L);
  const meaning = tr(L, shloka?.meaning, shloka?.meaning_hi);
  const dayLine = firstSentence(horo) ?? t.dayFallback;

  // the profile's moon sign and birth star; each row is left out when unknown
  const signIdx = parseRashi(profile?.rashi);
  const moonSign = profile?.rashi ? (signIdx != null ? SIGN[L][signIdx] : profile.rashi) : null;
  const birthStar = nakshatraName(profile?.nakshatra, L);
  const lunar = pg?.tithi ? lunarDay(pg.tithi, L) : "";

  async function download() {
    if (!card.current || busy) return;
    setBusy(true);
    try {
      const url = await toPng(card.current, { pixelRatio: 2.5, cacheBust: true });
      const a = document.createElement("a");
      a.href = url; a.download = "todays-message.png"; a.click();
      haptic(12);
      setToast(Date.now());
    } catch {} finally { setBusy(false); }
  }

  function whatsapp() {
    haptic("light");
    const parts = [t.shareHead(date)];
    if (shloka?.deva) parts.push(shloka.deva);
    if (meaning) parts.push(`"${meaning}"${shloka?.source ? `\n${shloka.source}` : ""}`);
    parts.push(t.shareFoot);
    window.open(`https://wa.me/?text=${encodeURIComponent(parts.join("\n\n"))}`, "_blank");
  }

  return (
    <div className={cx(s.page, serif.variable)}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={t.back}><CaretLeft size={20} weight="bold" /></button>
        <b className={s.title}>{t.title}</b>
        <span className={s.ic} />
      </div>

      <div className={cx(s.scroll, "no-scrollbar")}>
        <div className={s.inner}>
          {/* the card: what gets downloaded or shared */}
          <article ref={card} className={s.card}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={s.art} src={`/spot/deity-${deity.id}.webp`} alt="" />
            <p className={s.date}>{date}</p>
            {shloka?.deva && <p className={s.deva} lang="sa">{shloka.deva}</p>}
            {meaning && <p className={s.meaning}>{meaning}</p>}
            {shloka?.source && <p className={s.src}>{shloka.source}</p>}
            <p className={s.day}>{dayLine}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={s.mark} src="/brand/divasya-wordmark-ink.png" alt="Divasya" />
          </article>

          <div className={s.actions}>
            <button className={s.wa} onClick={whatsapp}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/whatsapp.svg" alt="" width={24} height={24} />
              {t.share}
            </button>
            <button className={s.save} onClick={download} disabled={busy} aria-label={t.save}>
              <DownloadSimple size={22} weight="bold" />
            </button>
          </div>

          <h3 className={s.h}>{t.yourDay}</h3>
          <ul className={s.rows}>
            {lunar && (
              <li><MoonStars size={20} weight="bold" /><div><span>{t.lunarDay}</span><b>{lunar}</b></div></li>
            )}
            {moonSign && (
              <li><CircleHalf size={20} weight="bold" /><div><span>{t.moonSign}</span><b>{moonSign}</b></div></li>
            )}
            {birthStar && (
              <li><StarFour size={20} weight="bold" /><div><span>{t.birthStar}</span><b>{birthStar}</b></div></li>
            )}
          </ul>
        </div>
      </div>

      {toast ? (
        <div key={toast} className={s.toast} role="status"><CheckCircle size={18} weight="fill" />{t.saved}</div>
      ) : null}
    </div>
  );
}
