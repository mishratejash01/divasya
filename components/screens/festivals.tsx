"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { Bell, CaretLeft, CaretRight, CaretUp } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { useCatalog, getFestivals, tr, type Festival } from "@/lib/catalog";
import { ShareButton } from "../share-button";
import { festivalText } from "@/lib/share-text";
import s from "./festivals.module.css";

/* ---------------- Festivals ----------------
   The next festival on a dawn sky with a live countdown, its samagri as
   artwork tiles to tick off, its vidhi as steps, and the festivals after it
   as a swipe row. Dates come from the catalog (lunar, so never guessed). */

type L = "en" | "hi";

const SAMAGRI = ["Fresh fruits", "Flowers", "Milk", "Incense sticks", "Curd", "Oil lamp", "Honey", "Sweets", "Rice"];
const SAMAGRI_HI = ["ताज़े फल", "फूल", "दूध", "अगरबत्ती", "दही", "दीया", "शहद", "मिठाई", "चावल"];

/** Content is written by people: keep the dot separator out of the screen. */
const clean = (t: string) => t.replace(/\s*·\s*/g, ", ");

// ---------------------------------------------------------------- deity art
type DeityArt = { src: string; g1: string; g2: string };
const DEITY: Record<string, DeityArt> = {
  surya: { src: "/spot/deity-surya.webp", g1: "#C2551A", g2: "#6A2108" },
  shiva: { src: "/spot/deity-shiva.webp", g1: "#3B3F7A", g2: "#161A3F" },
  radhakrishna: { src: "/spot/deity-radhakrishna.webp", g1: "#A2366B", g2: "#561238" },
  krishna: { src: "/spot/deity-krishna.webp", g1: "#2F5E8C", g2: "#13304F" },
  durga: { src: "/spot/deity-durga.webp", g1: "#9C2E22", g2: "#4E1009" },
  ram: { src: "/spot/deity-ram.webp", g1: "#B5651D", g2: "#5E2F08" },
  saraswati: { src: "/spot/deity-saraswati.webp", g1: "#3F6E8C", g2: "#1B3550" },
  lakshmi: { src: "/spot/deity-lakshmi.webp", g1: "#A66A12", g2: "#5A3305" },
  ganesha: { src: "/spot/deity-ganesha.webp", g1: "#B0461E", g2: "#5C1E08" },
  hanuman: { src: "/spot/deity-hanuman.webp", g1: "#A8401E", g2: "#57190A" },
  vishnu: { src: "/spot/deity-vishnu.webp", g1: "#2E5F8A", g2: "#14314D" },
  shani: { src: "/spot/deity-shani.webp", g1: "#3A3F55", g2: "#171A26" },
  kartikeya: { src: "/spot/deity-kartikeya.webp", g1: "#9C3B1E", g2: "#4E160A" },
};

// Matched by name so new festivals in the DB pick up their deity on their own.
const DEITY_RULES: [RegExp, keyof typeof DEITY][] = [
  [/sankranti|pongal|lohri|chhath|surya|ratha saptami|संक्रांति|पोंगल|छठ|सूर्य/, "surya"],
  [/shiv|mahashivratri|pradosh|sawan|shravan|शिव|प्रदोष|सावन/, "shiva"],
  [/holi|radha|होली|राधा/, "radhakrishna"],
  [/janmashtami|krishna|govardhan|कृष्ण|जन्माष्टमी|गोवर्धन/, "krishna"],
  [/navratri|navaratri|durga|dussehra|dashain|vijaya|kali|teej|karwa|karva|नवरात्रि|दुर्गा|दशहरा|काली|तीज|करवा/, "durga"],
  [/ram navami|ramnavami|rama|राम/, "ram"],
  [/vasant|basant|saraswati|वसंत|बसंत|सरस्वती/, "saraswati"],
  [/diwali|deepavali|dhanteras|lakshmi|laxmi|akshaya|sharad purnima|दिवाली|दीपावली|धनतेरस|लक्ष्मी|अक्षय/, "lakshmi"],
  [/ganesh|vinayak|chaturthi|गणेश|विनायक|चतुर्थी/, "ganesha"],
  [/hanuman|हनुमान/, "hanuman"],
  [/ekadashi|vishnu|narasimha|vaman|एकादशी|विष्णु/, "vishnu"],
  [/shani|शनि/, "shani"],
  [/skanda|kartik|murugan|स्कंद|कार्तिक/, "kartikeya"],
];
function deityFor(f: Festival): DeityArt {
  const n = `${f.name ?? ""} ${f.name_hi ?? ""}`.toLowerCase();
  for (const [re, id] of DEITY_RULES) if (re.test(n)) return DEITY[id];
  return DEITY.lakshmi;
}

// ---------------------------------------------------------------- samagri art
const SAMAGRI_ART: [RegExp, string][] = [
  [/thali|roli|kumkum|akshat|rice|chawal|chaval|थाली|रोली|अक्षत|चावल|कुमकुम/, "/mandir/aarti-thali.webp"],
  [/diya|deep|lamp|ghee|दीया|दीप|घी/, "/illustrations/diya.png"],
  [/marigold|genda|गेंदा/, "/mandir/flowers/marigold.webp"],
  [/lotus|kamal|कमल/, "/mandir/flowers/lotus.webp"],
  [/tulsi|तुलसी/, "/mandir/flowers/tulsi.webp"],
  [/shankh|conch|शंख/, "/mandir/inst/shankh.webp"],
  [/bell|ghanti|घंटी/, "/mandir/inst/bell.webp"],
  [/belpatra|bel patra|bilva|bael|बेलपत्र|बिल्व/, "/mandir/flowers/belpatra.webp"],
  [/hibiscus|gudhal|गुड़हल/, "/mandir/flowers/hibiscus.webp"],
  [/rose|gulab|गुलाब/, "/mandir/flowers/rose.webp"],
  [/jasmine|mogra|चमेली|मोगरा/, "/mandir/flowers/jasmine.webp"],
  [/kaner|कनेर/, "/mandir/flowers/kaner.webp"],
  [/flower|phool|pushp|फूल|पुष्प/, "/mandir/flowers/marigold.webp"],
  [/rudraksh|रुद्राक्ष/, "/illustrations/rudraksha.png"],
  [/modak|laddu|ladoo|मोदक|लड्डू/, "/illustrations/modak.png"],
  [/datura|धतूरा/, "/illustrations/datura.png"],
  [/palash|पलाश/, "/illustrations/palash.png"],
];
const samagriArt = (item: string) => {
  const t = item.toLowerCase();
  for (const [re, src] of SAMAGRI_ART) if (re.test(t)) return src;
  return "/mandir/aarti-thali.webp";
};

// ---------------------------------------------------------------- vidhi step
/** "Snaan: Bathe before sunrise" reads as a titled step; plain text stays plain. */
function splitStep(v: string): { head: string | null; body: string } {
  const t = clean(v).trim();
  const m = t.match(/^(.{2,28}?)\s*(?::|–|—|\s-\s)\s*(.+)$/);
  if (m) return { head: m[1], body: m[2] };
  return { head: null, body: t };
}

// ---------------------------------------------------------------- dates
const localDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const fmtLong = (iso: string, lang: L) =>
  localDate(iso).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short" });
const fmtShort = (iso: string, lang: L) =>
  localDate(iso).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short" });

function useCountdown(iso: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  if (!iso) return null;
  let ms = localDate(iso).getTime() - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 864e5); ms -= d * 864e5;
  const h = Math.floor(ms / 36e5); ms -= h * 36e5;
  const m = Math.floor(ms / 6e4);
  return { d, h, m };
}

// ---------------------------------------------------------------- screen
export function FestivalsScreen() {
  const { go, back, lang, haptic } = useApp();
  const festivals = useCatalog(getFestivals, []);
  const [seg, setSeg] = useState<"sam" | "vid">("sam");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState(false);

  const todayISO = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  })();
  const upcoming = festivals.filter((f) => f.date.slice(0, 10) >= todayISO);
  const list = upcoming.length ? upcoming : festivals;
  const hero: Festival | undefined = list[0];
  const after = list.slice(1);
  const rest = after.slice(0, 6);
  const count = useCountdown(hero?.date);
  const isToday = hero ? hero.date.slice(0, 10) === todayISO : false;

  // Prefer the Hindi list only when one was actually seeded; otherwise show the
  // English items rather than a blank grid.
  const heroSamagri = hero?.samagri?.length ? hero.samagri : SAMAGRI;
  const samagri = lang === "hi"
    ? (hero?.samagri_hi?.length ? hero.samagri_hi : (hero?.samagri?.length ? hero.samagri : SAMAGRI_HI))
    : heroSamagri;
  const vidhi = hero ? (lang === "hi" && hero.vidhi_hi?.length ? hero.vidhi_hi : hero.vidhi) : [];

  const ticked = samagri.filter((_, i) => done[String(i)]).length;
  const C = 97.4;

  const hi = lang === "hi";
  const t = (en: string, h: string) => (hi ? h : en);
  const hc = hi ? s.hi : undefined;

  const art = hero ? deityFor(hero) : null;
  const muhurat = hero ? clean(tr(lang, hero.muhurat, hero.muhurat_hi)) : "";
  const about = hero ? clean(tr(lang, hero.about, hero.about_hi)) : "";

  return (
    <div className={s.screen}>
      <div className={s.head}>
        <button onClick={back} aria-label={t("Back", "वापस")} className={s.back}>
          <CaretLeft size={22} weight="bold" />
        </button>
        <div className={cx(s.title, hc)}>{t("Festivals", "पर्व")}</div>
      </div>

      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        {/* Festival dates are served from the database: lunar, so they cannot
            be guessed. Say so rather than showing a blank screen. */}
        {!list.length && (
          <div className={s.empty}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/spot/festivals.webp" alt="" />
            <b className={hc}>{t("No festival dates loaded", "अभी कोई तिथि उपलब्ध नहीं")}</b>
            <p className={hc}>
              {t(
                "Upcoming festivals will appear here soon. Open Panchang for today's lunar day and auspicious times in the meantime.",
                "आगामी पर्व यहाँ जल्द ही दिखेंगे। तब तक आज की तिथि और मुहूर्त के लिए पंचांग देखें।",
              )}
            </p>
            <button className={hc} onClick={() => go("panchang")}>{t("Open Panchang", "पंचांग खोलें")}</button>
          </div>
        )}

        {hero && art && (
          <>
            <div className={s.hero}>
              <div className={s.sky} />
              <div className={s.sun} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.deity} src={art.src} alt="" />
              <span className={cx(s.chip, hc)}>
                <i className={s.chipDot} />
                {isToday ? t("Today", "आज") : t("Next festival", "अगला पर्व")}
              </span>
              <div className={s.glass}>
                <h2 className={hc}>{tr(lang, hero.name, hero.name_hi)}</h2>
                <div className={cx(s.meta, hc)}>
                  {fmtLong(hero.date, lang)}{muhurat ? `, ${muhurat}` : ""}
                </div>
                {count ? (
                  <div className={s.count}>
                    <div><b>{count.d}</b><small className={hc}>{t(count.d === 1 ? "day" : "days", "दिन")}</small></div>
                    <div><b>{count.h}</b><small className={hc}>{t(count.h === 1 ? "hour" : "hours", "घंटे")}</small></div>
                    <div><b>{count.m}</b><small className={hc}>{t("mins", "मिनट")}</small></div>
                  </div>
                ) : isToday ? (
                  <div className={cx(s.today, hc)}>{t("It is today", "आज है")}</div>
                ) : null}
                <div className={s.actions}>
                  <button className={cx(s.ghost, hc)} onClick={() => { haptic(6); go("reminders"); }}>
                    <Bell size={17} />{t("Remind me", "याद दिलाएँ")}
                  </button>
                  <button className={cx(s.solid, hc)} onClick={() => { haptic(8); go("puja"); }}>
                    {t("Book puja", "पूजा बुक करें")}
                  </button>
                </div>
              </div>
            </div>

            {about && <p className={cx(s.about, hc)}>{about}</p>}
            <div className={s.share}>
              <ShareButton
                text={() => festivalText({
                  name: tr(lang, hero.name, hero.name_hi),
                  deva: hi ? hero.deva : null,
                  date: hero.date,
                  about,
                  muhurat,
                  lang: hi ? "hi" : "en",
                })}
              />
            </div>

            <div className={s.seg}>
              <button data-feel="select" className={cx(seg === "sam" && s.on, hc)} onClick={() => setSeg("sam")}>
                {t("What you need", "सामग्री")}
              </button>
              <button data-feel="select" className={cx(seg === "vid" && s.on, hc)} onClick={() => setSeg("vid")}>
                {t("How to do the puja", "पूजा विधि")}
              </button>
            </div>

            {seg === "sam" && (
              <div className={s.pane}>
                <div className={s.ringRow}>
                  <div className={s.ring}>
                    <svg viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.5" />
                      <circle cx="18" cy="18" r="15.5" strokeDasharray={C}
                        strokeDashoffset={C * (1 - (samagri.length ? ticked / samagri.length : 0))} />
                    </svg>
                    <b>{ticked}</b>
                  </div>
                  <div>
                    <b className={hc}>{t("Get your thali ready", "अपनी थाली तैयार करें")}</b>
                    <span className={hc}>{t("Tap each item as you gather it", "जो सामग्री जुट जाए, उस पर टैप करें")}</span>
                  </div>
                </div>
                <div className={s.tiles}>
                  {samagri.map((item, i) => {
                    const key = String(i);
                    return (
                      <button key={key} className={cx(s.tile, done[key] && s.on)}
                        aria-pressed={!!done[key]}
                        onClick={() => { haptic(6); setDone((d) => ({ ...d, [key]: !d[key] })); }}>
                        <span className={s.tileArt}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={samagriArt(item)} alt="" loading="lazy" />
                        </span>
                        <span className={cx(s.tileName, hc)}>{clean(item)}</span>
                        <i className={s.tick} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {seg === "vid" && (
              <div className={s.pane}>
                {vidhi.length > 0 ? (
                  <ol className={s.steps}>
                    {vidhi.map((v, i) => {
                      const st = splitStep(v);
                      return (
                        <li key={i}>
                          <span className={s.stepDot}>{i + 1}</span>
                          <div>
                            {st.head && <b className={hc}>{st.head}</b>}
                            <p className={cx(hc, !st.head && s.solo)}>{st.body}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className={cx(s.emptyPane, hc)}>
                    {t("The steps of the puja for this festival are being written.", "इस पर्व की पूजा विधि जल्द ही यहाँ होगी।")}
                  </p>
                )}
              </div>
            )}

            {rest.length > 0 && (
              <>
                <div className={s.upHead}>
                  <h3 className={hc}>{t("Coming up", "आगामी पर्व")}</h3>
                  {after.length > 0 && (
                    <button className={cx(s.seeAll, hc)} onClick={() => { haptic(5); setShowAll((v) => !v); }}>
                      {showAll ? t("Show less", "कम दिखाएँ") : t("See all", "सभी देखें")}
                      {showAll ? <CaretUp size={13} weight="bold" /> : <CaretRight size={13} weight="bold" />}
                    </button>
                  )}
                </div>

                {!showAll && (
                  <div className={cx(s.row, "no-scrollbar")}>
                    {rest.map((f) => {
                      const a = deityFor(f);
                      return (
                        <div key={f.id} className={s.card} style={{ "--g1": a.g1, "--g2": a.g2 } as CSSProperties}>
                          <span className={cx(s.cardDate, hc)}>{fmtShort(f.date, lang)}</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={a.src} alt="" loading="lazy" />
                          <div className={cx(s.cardName, hc)}>{tr(lang, f.name, f.name_hi)}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showAll && (
                  <div className={s.list}>
                    {after.map((f) => {
                      const a = deityFor(f);
                      return (
                        <div key={f.id} className={s.listRow}>
                          <span className={s.listArt} style={{ "--g1": a.g1, "--g2": a.g2 } as CSSProperties}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={a.src} alt="" loading="lazy" />
                          </span>
                          <span className={cx(s.listName, hc)}>{tr(lang, f.name, f.name_hi)}</span>
                          <span className={cx(s.listDate, hc)}>{fmtShort(f.date, lang)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            <div className={s.bottom} />
          </>
        )}
      </div>
    </div>
  );
}
