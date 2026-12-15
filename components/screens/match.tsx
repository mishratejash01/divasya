"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CaretLeft } from "@phosphor-icons/react";
import { gunaMilan, type KootaScore, type MatchReport } from "@/lib/matching/index";
import { NAKSHATRAS } from "@/lib/astro/constants";
import { useApp } from "../app-context";
import { Iconify } from "../iconify";
import "../muhurat/icons";
import { BottomSheet } from "../muhurat/sheet";
import s from "../match/match.module.css";

/* ------------------------------------------------------------------ *
 * Horoscope Match (Ashtakoota guna milan). Both people's Moon sign and
 * birth star come from the kundli engine (/api/kundli); the 36-point
 * score, the eight areas and the two serious checks come from the
 * matching engine (lib/matching, pure, run here on the device).
 * ------------------------------------------------------------------ */

type Lang = "en" | "hi";
type Person = { name: string; dob: string; tob: string; place: string };
type Who = { name: string; sign: number };
type Result = { report: MatchReport; her: Who; his: Who };

const STORE = "divasya:match:v1";
const EMPTY: Person = { name: "", dob: "", tob: "", place: "" };

const SIGN = {
  en: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
  hi: ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"],
};
const SIGN_ART = ["mesha", "vrishabha", "mithuna", "karka", "simha", "kanya", "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"];

const VERDICT: Record<string, { en: string; hi: string }> = {
  Excellent: { en: "Excellent match", hi: "उत्तम मिलान" },
  "Very good": { en: "Very good match", hi: "बहुत अच्छा मिलान" },
  Acceptable: { en: "Acceptable match", hi: "स्वीकार्य मिलान" },
  "Not recommended": { en: "Not recommended", hi: "अनुशंसित नहीं" },
};

// The eight areas, heaviest first, each in plain words for a full, partial or
// empty score.
type Tier = { full: string; some: string; none: string };
const AREAS: { koota: string; en: string; hi: string; lineEn: Tier; lineHi: Tier }[] = [
  {
    koota: "Nadi", en: "Health & children", hi: "स्वास्थ्य और संतान",
    lineEn: {
      full: "Your bodies and energies suit each other well. A strong sign for health and for children.",
      some: "Your bodies and energies suit each other well. A strong sign for health and for children.",
      none: "You share the same body energy. Tradition asks for care here around health and children.",
    },
    lineHi: {
      full: "आप दोनों की शारीरिक ऊर्जा एक-दूसरे के अनुकूल है। स्वास्थ्य और संतान के लिए यह शुभ संकेत है।",
      some: "आप दोनों की शारीरिक ऊर्जा एक-दूसरे के अनुकूल है। स्वास्थ्य और संतान के लिए यह शुभ संकेत है।",
      none: "आप दोनों की शारीरिक ऊर्जा एक जैसी है। परंपरा में स्वास्थ्य और संतान को लेकर सावधानी की बात कही गई है।",
    },
  },
  {
    koota: "Bhakoot", en: "Love & family growth", hi: "प्रेम और परिवार की वृद्धि",
    lineEn: {
      full: "Your Moon signs sit kindly to each other. Love, money and family tend to grow together.",
      some: "Your Moon signs sit kindly to each other. Love, money and family tend to grow together.",
      none: "Your Moon signs sit uneasily to each other. Love and family growth may need more effort.",
    },
    lineHi: {
      full: "आपकी चंद्र राशियाँ एक-दूसरे के अनुकूल हैं। प्रेम, धन और परिवार साथ-साथ बढ़ते हैं।",
      some: "आपकी चंद्र राशियाँ एक-दूसरे के अनुकूल हैं। प्रेम, धन और परिवार साथ-साथ बढ़ते हैं।",
      none: "आपकी चंद्र राशियाँ एक-दूसरे से असहज स्थिति में हैं। प्रेम और परिवार की वृद्धि में अधिक प्रयास लग सकता है।",
    },
  },
  {
    koota: "Gana", en: "Temperament", hi: "स्वभाव",
    lineEn: {
      full: "Your natures are alike. You settle disagreements easily.",
      some: "One of you is calmer, the other more intense. Give each other room when tempers rise.",
      none: "Your natures pull in different directions. Patience with each other matters most here.",
    },
    lineHi: {
      full: "आप दोनों का स्वभाव मिलता-जुलता है। मतभेद आसानी से सुलझ जाते हैं।",
      some: "आप में से एक शांत है, दूसरा अधिक तीव्र। गुस्से के समय एक-दूसरे को जगह दें।",
      none: "आप दोनों का स्वभाव अलग दिशाओं में खिंचता है। यहाँ एक-दूसरे के प्रति धैर्य सबसे ज़रूरी है।",
    },
  },
  {
    koota: "Graha Maitri", en: "Friendship & thinking", hi: "मित्रता और सोच",
    lineEn: {
      full: "You think alike on most things and enjoy each other's company.",
      some: "You see some things differently. Talking things through keeps you close.",
      none: "Your ways of thinking differ a lot. Respect for each other's view is the bridge.",
    },
    lineHi: {
      full: "ज़्यादातर बातों में आपकी सोच मिलती है और आप एक-दूसरे का साथ पसंद करते हैं।",
      some: "कुछ बातों को आप अलग नज़र से देखते हैं। बात करते रहने से निकटता बनी रहती है।",
      none: "आपके सोचने के ढंग काफ़ी अलग हैं। एक-दूसरे की राय का सम्मान ही पुल है।",
    },
  },
  {
    koota: "Yoni", en: "Natural chemistry", hi: "स्वाभाविक जुड़ाव",
    lineEn: {
      full: "A strong natural pull between you, in body and in feeling.",
      some: "A steady, comfortable bond rather than a fiery one.",
      none: "Your natural instincts clash. Gentleness and care help the bond grow.",
    },
    lineHi: {
      full: "आप दोनों के बीच तन और मन का गहरा स्वाभाविक आकर्षण है।",
      some: "एक स्थिर और सहज रिश्ता, तेज़ आग जैसा नहीं।",
      none: "आपकी स्वाभाविक प्रवृत्तियाँ टकराती हैं। कोमलता और देखभाल से रिश्ता बढ़ता है।",
    },
  },
  {
    koota: "Tara", en: "Luck together", hi: "साथ का भाग्य",
    lineEn: {
      full: "Good fortune favours you as a pair.",
      some: "An average share of good fortune. Patience in hard times helps.",
      none: "Luck may test you together at times. Face hard days side by side.",
    },
    lineHi: {
      full: "जोड़ी के रूप में भाग्य आपका साथ देता है।",
      some: "भाग्य का औसत साथ। कठिन समय में धैर्य काम आता है।",
      none: "कभी-कभी भाग्य आपकी परीक्षा ले सकता है। कठिन दिनों का सामना साथ मिलकर करें।",
    },
  },
  {
    koota: "Vashya", en: "Mutual pull", hi: "आपसी आकर्षण",
    lineEn: {
      full: "You naturally draw each other close.",
      some: "Each of you can sway the other, in balance.",
      none: "Neither of you easily sways the other. Meet each other halfway.",
    },
    lineHi: {
      full: "आप स्वाभाविक रूप से एक-दूसरे को करीब खींचते हैं।",
      some: "आप दोनों एक-दूसरे को संतुलन में प्रभावित करते हैं।",
      none: "कोई भी दूसरे को आसानी से नहीं मनाता। बीच का रास्ता अपनाएँ।",
    },
  },
  {
    koota: "Varna", en: "Values & outlook", hi: "मूल्य और दृष्टिकोण",
    lineEn: {
      full: "You share the same outlook on duty and growth.",
      some: "You share the same outlook on duty and growth.",
      none: "You see duty and growth a little differently. Learn from each other's view.",
    },
    lineHi: {
      full: "कर्तव्य और उन्नति पर आपका दृष्टिकोण एक है।",
      some: "कर्तव्य और उन्नति पर आपका दृष्टिकोण एक है।",
      none: "कर्तव्य और उन्नति को आप थोड़ा अलग देखते हैं। एक-दूसरे से सीखें।",
    },
  },
];

const fmtPts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const tierOf = (k: KootaScore): keyof Tier => (k.points === 0 ? "none" : k.points >= k.max * 0.8 ? "full" : "some");

function readSaved(): { her: Person; his: Person } | null {
  try {
    const raw = localStorage.getItem(STORE);
    const v = raw ? JSON.parse(raw) : null;
    return v && v.her && v.his ? { her: { ...EMPTY, ...v.her }, his: { ...EMPTY, ...v.his } } : null;
  } catch { return null; }
}

/** Moon sign (0-11) and birth star (0-26) for one person, from the kundli engine. */
async function moonOf(p: Person): Promise<{ rashi: number; nakshatra: number }> {
  const q = new URLSearchParams({ dob: p.dob });
  if (p.tob) q.set("tob", p.tob);
  if (p.place.trim()) q.set("place", p.place.trim());
  const r = await fetch(`/api/kundli?${q}`);
  const d = await r.json();
  const rashi = d?.grahas?.moon?.signIndex;
  const nakshatra = NAKSHATRAS.indexOf(d?.moon?.nakshatra);
  if (typeof rashi !== "number" || nakshatra < 0) throw new Error(d?.error || "no moon");
  return { rashi, nakshatra };
}

export function MatchScreen() {
  const { back, go, haptic, profile, user, loading, profileLoaded, lang: appLang } = useApp();
  const lang: Lang = appLang === "hi" ? "hi" : "en";
  const hi = lang === "hi";

  const [people, setPeople] = useState<{ her: Person; his: Person }>({ her: EMPTY, his: EMPTY });
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<"her" | "his">("her");
  const [sheet, setSheet] = useState(false);
  const [need, setNeed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());

  const compute = useCallback(async (her: Person, his: Person) => {
    setBusy(true); setErr(false);
    try {
      const [h, m] = await Promise.all([moonOf(her), moonOf(his)]);
      const report = gunaMilan(m, h); // the engine takes (boy, girl)
      setRes({
        report,
        her: { name: her.name.trim(), sign: h.rashi },
        his: { name: his.name.trim(), sign: m.rashi },
      });
      setOpen(new Set());
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }, []);

  // Start from the last match on this device, else put the user's own birth
  // details on their side and ask for the other person's.
  useEffect(() => {
    if (ready) return;
    const saved = readSaved();
    if (saved) {
      setPeople(saved);
      setReady(true);
      if (saved.her.dob && saved.his.dob) compute(saved.her, saved.his);
      else setSheet(true);
      return;
    }
    if (loading || (user && !profileLoaded)) return;
    const me: Person = {
      name: profile?.name || "",
      dob: profile?.dob || "",
      tob: profile?.tob || "",
      place: profile?.birthplace || "",
    };
    const iAmHer = (profile?.gender || "").toLowerCase() === "female";
    setPeople(iAmHer ? { her: me, his: EMPTY } : { her: EMPTY, his: me });
    setTab(iAmHer ? "his" : "her");
    setReady(true);
    setSheet(true);
  }, [profile, ready, compute, loading, user, profileLoaded]);

  // The score counts up as the arc fills from her side towards his.
  const total = res?.report.total ?? 0;
  const [shownNum, setShownNum] = useState(0);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!res) return;
    setArmed(false); setShownNum(0);
    let raf = 0;
    const a = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setArmed(true)); });
    const t0 = performance.now(), dur = 1400;
    let tick = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setShownNum(Math.round(res.report.total * e * 2) / 2);
      if (k < 1) tick = requestAnimationFrame(step); else haptic(12);
    };
    tick = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(raf); cancelAnimationFrame(tick); };
  }, [res, haptic]);

  const edit = (k: keyof Person, v: string) => { setNeed(false); setPeople((p) => ({ ...p, [tab]: { ...p[tab], [k]: v } })); };

  const submit = () => {
    if (!people.her.dob || !people.his.dob) {
      haptic([10, 40, 10]);
      setNeed(true);
      setTab(!people.her.dob ? "her" : "his");
      return;
    }
    haptic(12);
    try { localStorage.setItem(STORE, JSON.stringify(people)); } catch { /* storage blocked */ }
    setSheet(false);
    compute(people.her, people.his);
  };

  const share = async () => {
    haptic(8);
    if (!res) return;
    const v = VERDICT[res.report.verdict]?.[lang] ?? res.report.verdict;
    const text = hi
      ? `हमारा कुंडली मिलान: 36 में से ${fmtPts(res.report.total)} गुण, ${v}`
      : `Our horoscope match: ${fmtPts(res.report.total)} of 36 points, ${v.toLowerCase()}`;
    try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard?.writeText(text); } catch { /* dismissed */ }
  };

  const openSheet = () => { haptic(8); setNeed(false); setSheet(true); };

  const byKoota = new Map(res?.report.kootas.map((k) => [k.koota, k]) ?? []);
  const nadiHit = !!res?.report.doshas.some((d) => d.startsWith("Nadi"));
  const bhakootHit = !!res?.report.doshas.some((d) => d.startsWith("Bhakoot"));
  const cur = people[tab];
  const herName = res?.her.name || (hi ? "वधू" : "Her");
  const hisName = res?.his.name || (hi ? "वर" : "Him");

  return (
    <div className={s.root}>
      <div className={s.head}>
        <button className={s.ic} onClick={() => { haptic(8); back(); }} aria-label={hi ? "वापस" : "Back"}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <div className={s.title}>{hi ? "कुंडली मिलान" : "Horoscope Match"}</div>
        <button className={s.ic} onClick={share} aria-label={hi ? "साझा करें" : "Share"}>
          <Iconify icon="solar:share-linear" width={20} height={20} />
        </button>
      </div>

      <div className={`${s.scroll} no-scrollbar screen-bottom`}>
        {res && !busy ? (
          <>
            {/* the two of them, joined by the score */}
            <section className={s.hero}>
              <svg className={s.arc} viewBox="0 0 300 160" aria-hidden>
                <path className={s.arcBg} d="M38 138 A112 112 0 0 1 262 138" />
                <path
                  className={s.arcFill}
                  d="M38 138 A112 112 0 0 1 262 138"
                  pathLength={100}
                  style={{ strokeDasharray: 100, strokeDashoffset: armed ? 100 * (1 - total / 36) : 100 }}
                />
              </svg>
              <div className={`${s.who} ${s.left}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/rashi/${SIGN_ART[res.her.sign]}.webp`} alt="" />
                <b>{herName}</b>
                <span>{SIGN[lang][res.her.sign]}</span>
              </div>
              <div className={`${s.who} ${s.right}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/rashi/${SIGN_ART[res.his.sign]}.webp`} alt="" />
                <b>{hisName}</b>
                <span>{SIGN[lang][res.his.sign]}</span>
              </div>
              <div className={s.score}>
                <b>{fmtPts(shownNum)}<small>/36</small></b>
                <span>{VERDICT[res.report.verdict]?.[lang] ?? res.report.verdict}</span>
              </div>
            </section>
            <button className={s.edit} onClick={openSheet}>
              <Iconify icon="solar:pen-2-linear" width={16} height={16} />
              {hi ? "विवरण बदलें" : "Change details"}
            </button>

            {/* the eight areas */}
            <h3 className={s.h}>{hi ? "आपके मिलान के आठ पहलू" : "Eight areas of your match"}</h3>
            <div className={s.areas}>
              {AREAS.map((a, i) => {
                const k = byKoota.get(a.koota);
                if (!k) return null;
                const isOpen = open.has(i);
                return (
                  <button
                    key={a.koota}
                    className={`${s.area} ${isOpen ? s.open : ""}`}
                    aria-expanded={isOpen}
                    onClick={() => {
                      haptic(8);
                      setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
                    }}
                  >
                    <div className={s.arow}>
                      <b>{hi ? a.hi : a.en}</b>
                      {hi
                        ? <span>{k.max} में से <strong>{fmtPts(k.points)}</strong></span>
                        : <span><strong>{fmtPts(k.points)}</strong> of {k.max}</span>}
                    </div>
                    <div className={s.steps}>
                      {Array.from({ length: k.max }, (_, j) => (
                        <i key={j} className={j + 1 <= k.points ? s.on : j < k.points ? s.half : undefined} />
                      ))}
                    </div>
                    <p>{(hi ? a.lineHi : a.lineEn)[tierOf(k)]}</p>
                  </button>
                );
              })}
            </div>

            {/* the two serious checks: flagged even when the total is high */}
            <h3 className={s.h}>{hi ? "दो गंभीर जाँच" : "Two serious checks"}</h3>
            <div className={s.checks}>
              <div className={`${s.check} ${nadiHit ? s.hit : ""}`}>
                <i />
                <div>
                  <b>{hi ? "नाड़ी दोष" : "Health-energy clash"}</b>
                  <span>
                    {nadiHit
                      ? (hi ? "दोनों की नाड़ी एक है, जिसे परंपरा स्वास्थ्य और संतान से जोड़ती है। उपाय के लिए ज्योतिषी से बात करें।"
                            : "Both born with the same body energy, which tradition links to health and children. Speak to an astrologer about remedies.")
                      : (hi ? "यह दोष नहीं है। आप इसमें निश्चिंत रहें।" : "Not present. You are clear on this one.")}
                  </span>
                </div>
              </div>
              <div className={`${s.check} ${bhakootHit ? s.hit : ""}`}>
                <i />
                <div>
                  <b>{hi ? "भकूट दोष" : "Moon-sign clash"}</b>
                  <span>
                    {bhakootHit
                      ? (hi ? "आपकी चंद्र राशियाँ एक-दूसरे से असहज स्थिति में हैं। उपाय के लिए ज्योतिषी से बात करें।"
                            : "Your Moon signs sit in an uneasy position to each other. Speak to an astrologer about remedies.")
                      : (hi ? "यह दोष नहीं है। आप इसमें निश्चिंत रहें।" : "Not present. You are clear on this one.")}
                  </span>
                </div>
              </div>
            </div>

            <button className={s.cta} onClick={() => { haptic(10); go("ai", { mode: "jyotishi" }); }}>
              <span>{hi ? "इस मिलान के बारे में ज्योतिषी से पूछें" : "Ask an astrologer about this match"}</span>
              <em><ArrowRight size={15} weight="bold" /></em>
            </button>
          </>
        ) : (
          <>
            <p className={s.msg}>
              {busy
                ? (hi ? "दोनों कुंडलियाँ पढ़ी जा रही हैं…" : "Reading both charts…")
                : err
                  ? (hi ? "अभी मिलान नहीं हो सका। विवरण देखकर फिर से कोशिश करें।" : "Could not read the charts right now. Check the details and try again.")
                  : (hi ? "मिलान देखने के लिए दोनों का जन्म विवरण भरें।" : "Add both birth details to see your match.")}
            </p>
            {!busy && (
              <button className={s.edit} onClick={openSheet}>
                <Iconify icon="solar:pen-2-linear" width={16} height={16} />
                {hi ? "जन्म विवरण भरें" : "Add birth details"}
              </button>
            )}
          </>
        )}
      </div>

      {/* entry: both people's birth details */}
      <BottomSheet open={sheet} onClose={() => setSheet(false)}>
        <b className={s.sheetTitle}>{hi ? "जन्म विवरण" : "Birth details"}</b>
        <div className={s.tabs} role="tablist">
          {(["her", "his"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? s.on : undefined}
              onClick={() => { haptic(8); setTab(t); }}
            >
              {t === "her" ? (hi ? "वधू" : "Her") : (hi ? "वर" : "His")}
            </button>
          ))}
        </div>
        <div className={s.form} key={tab}>
          <label>
            <span>{hi ? "नाम" : "Name"}</span>
            <input value={cur.name} onChange={(e) => edit("name", e.target.value)} autoComplete="off" />
          </label>
          <label>
            <span>{hi ? "जन्म तिथि" : "Date of birth"}</span>
            <input type="date" value={cur.dob} onChange={(e) => edit("dob", e.target.value)} max={new Date().toISOString().slice(0, 10)} />
          </label>
          <label>
            <span>{hi ? "जन्म समय" : "Time of birth"}</span>
            <input type="time" value={cur.tob} onChange={(e) => edit("tob", e.target.value)} />
          </label>
          <label>
            <span>{hi ? "जन्म स्थान" : "Place of birth"}</span>
            <input value={cur.place} onChange={(e) => edit("place", e.target.value)} autoComplete="off" />
          </label>
        </div>
        {need && (
          <p className={s.need}>{hi ? "दोनों की जन्म तिथि भरें।" : "Add the date of birth for both."}</p>
        )}
        <button className={`${s.cta} ${s.go}`} onClick={submit}>
          <span>{hi ? "हमारा मिलान देखें" : "See our match"}</span>
          <em><ArrowRight size={15} weight="bold" /></em>
        </button>
      </BottomSheet>
    </div>
  );
}

export default MatchScreen;
