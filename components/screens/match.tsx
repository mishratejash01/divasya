"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CaretLeft } from "@phosphor-icons/react";
import type { MatchResult, Verdict } from "@/lib/reports/match";
import type { MangalRef, MangalResult } from "@/lib/matching/mangal";
import { authHeaders, usePremiumAccess } from "@/lib/premium-client";
import { useApp } from "../app-context";
import { feel } from "@/lib/feel";
import { ticksBetween } from "@/lib/feel-moments";
import { Iconify } from "../iconify";
import { PremiumGate, PremiumLock } from "../premium-gate";
import "../muhurat/icons";
import { BottomSheet } from "../muhurat/sheet";
import { usePdfReport } from "../kundli/pdf-report";
import { PlaceInput } from "../place-input";
import { ShareButton } from "../share-button";
import { shareViaSystem } from "@/lib/share";
import {
  FEATURED_IDS, celebrityById, celebritySides, celebShareText, searchCelebrities, type Celebrity,
} from "@/lib/celebrities";
import s from "../match/match.module.css";

/* ------------------------------------------------------------------ *
 * Horoscope Match (Ashtakoota guna milan). Both charts are cast on the
 * server (/api/matching, premium "matching"): the 36-point score, the
 * eight areas, the health-energy and Moon-sign checks with their
 * classical exceptions, and the Mars check for each person and the pair.
 * The PDF of the same match comes from /api/report/matching.
 * ------------------------------------------------------------------ */

type Lang = "en" | "hi";
type Person = { name: string; dob: string; tob: string; place: string };
type Side = "groom" | "bride";
/** a match with a celebrity: who, and whether the classical couple words fit */
type CelebPick = { c: Celebrity; couple: boolean };
/** the match and the exact details it was cast from (the PDF uses these) */
type Result = { match: MatchResult; her: Person; his: Person; celeb?: CelebPick };
type KootaScore = { points: number; max: number };

const STORE = "divasya:match:v1";
const EMPTY: Person = { name: "", dob: "", tob: "", place: "" };

const SIGN = {
  en: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
  hi: ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"],
};
const SIGN_ART = ["mesha", "vrishabha", "mithuna", "karka", "simha", "kanya", "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"];

const VERDICT: Record<Verdict, { en: string; hi: string }> = {
  excellent: { en: "Excellent match", hi: "उत्तम मिलान" },
  very_good: { en: "Very good match", hi: "बहुत अच्छा मिलान" },
  acceptable: { en: "Acceptable match", hi: "स्वीकार्य मिलान" },
  not_recommended: { en: "Not recommended", hi: "अनुशंसित नहीं" },
};

// For a celebrity who is not the opposite gender: compatibility, not marriage.
const COMPAT: Record<Verdict, { en: string; hi: string }> = {
  excellent: { en: "Excellent compatibility", hi: "उत्तम अनुकूलता" },
  very_good: { en: "Very good compatibility", hi: "बहुत अच्छी अनुकूलता" },
  acceptable: { en: "Good compatibility", hi: "अच्छी अनुकूलता" },
  not_recommended: { en: "Low compatibility", hi: "कम अनुकूलता" },
};
const verdictWords = (v: Verdict, celeb?: CelebPick) => (celeb && !celeb.couple ? COMPAT : VERDICT)[v];

const FEATURED = FEATURED_IDS.map(celebrityById).filter((c): c is Celebrity => !!c);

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
const hasBirth = (p: Person) => !!p.dob && p.place.trim().length >= 2;

function readSaved(): { her: Person; his: Person } | null {
  try {
    const raw = localStorage.getItem(STORE);
    const v = raw ? JSON.parse(raw) : null;
    return v && v.her && v.his ? { her: { ...EMPTY, ...v.her }, his: { ...EMPTY, ...v.his } } : null;
  } catch { return null; }
}

const forApi = (p: Person) => ({ name: p.name.trim(), dob: p.dob, tob: p.tob || null, place: p.place.trim() });

/* ---------------------------------------------------------------- words for the checks */

const REF_WORD: Record<Lang, Record<MangalRef, string>> = {
  en: { lagna: "the rising sign", moon: "the Moon", venus: "Venus" },
  hi: { lagna: "लग्न", moon: "चंद्र", venus: "शुक्र" },
};
const joinWords = (w: string[], lang: Lang) => {
  const and = lang === "hi" ? " और " : " and ";
  return w.length <= 1 ? w.join("") : `${w.slice(0, -1).join(", ")}${and}${w[w.length - 1]}`;
};
const refsOf = (r: MangalResult, lang: Lang) => joinWords(r.triggered.map((x) => REF_WORD[lang][x]), lang);

function nadiLine(m: MatchResult, hi: boolean): string {
  const n = m.nadi;
  if (!n.dosha) return hi ? "यह दोष नहीं है। आप इसमें निश्चिंत रहें।" : "Not present. You are clear on this one.";
  if (n.exception === "same_rashi") return hi
    ? "आप दोनों की शारीरिक ऊर्जा एक है, पर आपके चंद्रमा एक ही राशि में हैं, जिसे परंपरा इस दोष का निवारण मानती है।"
    : "You share the same body energy, but your Moons sit in the same sign, which tradition accepts as removing the concern.";
  if (n.exception === "same_nakshatra_other_rashi") return hi
    ? "आप दोनों की शारीरिक ऊर्जा एक है, पर आपका जन्म नक्षत्र एक होते हुए भी राशियाँ अलग हैं, जिसे परंपरा इस दोष का निवारण मानती है।"
    : "You share the same body energy, but you share a birth star in different signs, which tradition accepts as removing the concern.";
  if (n.exception === "same_nakshatra_other_pada") return hi
    ? "आप दोनों की शारीरिक ऊर्जा एक है, पर आपका जन्म नक्षत्र एक होते हुए भी चरण अलग हैं, जिसे परंपरा इस दोष का निवारण मानती है।"
    : "You share the same body energy, but you were born in different quarters of the same birth star, which tradition accepts as removing the concern.";
  return hi
    ? "दोनों की नाड़ी एक है, जिसे परंपरा स्वास्थ्य और संतान से जोड़ती है। उपाय के लिए ज्योतिषी से बात करें।"
    : "Both born with the same body energy, which tradition links to health and children. Speak to an astrologer about remedies.";
}

function bhakootLine(m: MatchResult, hi: boolean): string {
  const b = m.bhakoot;
  if (!b.dosha) return hi ? "यह दोष नहीं है। आप इसमें निश्चिंत रहें।" : "Not present. You are clear on this one.";
  if (b.reason === "same_lord") return hi
    ? "आपकी चंद्र राशियाँ असहज स्थिति में हैं, पर दोनों का स्वामी ग्रह एक है, जिसे परंपरा इस दोष का निवारण मानती है।"
    : "Your Moon signs sit uneasily to each other, but both are ruled by the same planet, which tradition accepts as removing the concern.";
  if (b.reason === "friendly_lords") return hi
    ? "आपकी चंद्र राशियाँ असहज स्थिति में हैं, पर उनके स्वामी ग्रह आपस में मित्र हैं, जिसे परंपरा इस दोष का निवारण मानती है।"
    : "Your Moon signs sit uneasily to each other, but the planets that rule them are natural friends, which tradition accepts as removing the concern.";
  return hi
    ? "आपकी चंद्र राशियाँ एक-दूसरे से असहज स्थिति में हैं। उपाय के लिए ज्योतिषी से बात करें।"
    : "Your Moon signs sit in an uneasy position to each other. Speak to an astrologer about remedies.";
}

function marsLine(m: MatchResult, lang: Lang, her: string, his: string): string {
  const hi = lang === "hi";
  const { groom, bride, pair } = m.mangal;
  if (pair.status === "mutual") return hi
    ? "आप दोनों की कुंडली में मंगल संवेदनशील स्थान पर है, और दोनों एक-दूसरे को संतुलित करते हैं। परंपरा इसे मिलान मानती है।"
    : "Both of you have Mars in a sensitive place, and the two balance each other. Tradition treats you as matched on this one.";
  if (pair.status === "groom_only" || pair.status === "bride_only") {
    const [yes, no, r]: [string, string, MangalResult] = pair.status === "groom_only" ? [his, her, groom] : [her, his, bride];
    return hi
      ? `${yes} की कुंडली में मंगल ${refsOf(r, lang)} से गिनने पर संवेदनशील स्थान पर है, और ${no} की कुंडली में नहीं। उपाय के लिए ज्योतिषी से बात करें।`
      : `${yes} has Mars in a sensitive place, counted from ${refsOf(r, lang)}, and ${no} does not. Speak to an astrologer about remedies.`;
  }
  const eased = ([[his, groom], [her, bride]] as const).filter(([, r]) => r.cancelled);
  if (eased.length) {
    const who = joinWords(eased.map(([n]) => n), lang);
    const own = eased.every(([, r]) => r.cancellation === "own_sign");
    return hi
      ? `${who} की कुंडली में मंगल संवेदनशील स्थान पर है, पर वहाँ ${own ? "अपनी ही राशि में" : "उच्च का"} होकर बलवान है, जिससे यह चिंता दूर हो जाती है। आप इसमें निश्चिंत रहें।`
      : `Mars sits in a sensitive place for ${who}, but it is strong there ${own ? "in its own sign" : "at its highest"}, which removes the concern. You are clear on this one.`;
  }
  return hi
    ? "आप दोनों में से किसी की कुंडली में मंगल संवेदनशील स्थान पर नहीं है। आप इसमें निश्चिंत रहें।"
    : "Neither of you has Mars in a sensitive place. You are clear on this one.";
}

/* ---------------------------------------------------------------- screen */

export function MatchScreen() {
  const { back, go, haptic, profile, user, loading, profileLoaded, lang: appLang } = useApp();
  const lang: Lang = appLang === "hi" ? "hi" : "en";
  const hi = lang === "hi";
  const access = usePremiumAccess("matching");
  const pdf = usePdfReport(lang);

  const [people, setPeople] = useState<{ her: Person; his: Person }>({ her: EMPTY, his: EMPTY });
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<"her" | "his">("her");
  const [sheet, setSheet] = useState(false);
  const [need, setNeed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [celebSheet, setCelebSheet] = useState(false);
  const [q, setQ] = useState("");
  // set when a celebrity was picked but the person's own birth details are missing
  const [needMe, setNeedMe] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const compute = useCallback(async (her: Person, his: Person, celeb?: CelebPick) => {
    setBusy(true); setErr(null); setNeedMe(null); setShareNote(null);
    const generic = hi ? "अभी मिलान नहीं हो सका। विवरण देखकर फिर से कोशिश करें।" : "Could not read the charts right now. Check the details and try again.";
    try {
      const r = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ groom: forApi(his), bride: forApi(her) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        const who = d?.who as Side | undefined;
        const side = who === "groom" ? "his" : "her";
        if (r.status === 401) setErr(hi ? "मिलान देखने के लिए साइन इन करें।" : "Please sign in to see your match.");
        else if (celeb && who) {
          // the person's own details failed (the celebrity's are tested data)
          const mine = (who === "groom") === (celebritySides(null, celeb.c).user === "groom");
          setErr(mine
            ? (hi ? "अपनी प्रोफ़ाइल में अपना जन्म विवरण जाँचें।" : "Check your birth details in your profile.")
            : generic);
        } else if (r.status === 402) setErr(hi ? "कुंडली मिलान प्रीमियम सुविधा है।" : "Horoscope Match is a premium feature.");
        else if (who && d?.error === "place_not_found") {
          setTab(side);
          setErr(side === "her"
            ? (hi ? "वधू का जन्म स्थान नहीं मिला। पास का शहर लिखकर देखें।" : "Her place of birth could not be found. Try the nearest city.")
            : (hi ? "वर का जन्म स्थान नहीं मिला। पास का शहर लिखकर देखें।" : "His place of birth could not be found. Try the nearest city."));
        } else if (who) {
          setTab(side);
          setErr(side === "her"
            ? (hi ? "वधू का जन्म विवरण जाँचें।" : "Check her birth details.")
            : (hi ? "वर का जन्म विवरण जाँचें।" : "Check his birth details."));
        } else setErr(generic);
        return;
      }
      setRes({ match: d as MatchResult, her, his, celeb });
      setOpen(new Set());
    } catch {
      setErr(generic);
    } finally {
      setBusy(false);
    }
  }, [hi]);

  // Start from the last match on this device, else put the user's own birth
  // details on their side and ask for the other person's. Nothing starts
  // while the feature is locked behind a purchase.
  useEffect(() => {
    if (ready || !access.loaded || access.locked) return;
    const saved = readSaved();
    if (saved) {
      setPeople(saved);
      setReady(true);
      if (hasBirth(saved.her) && hasBirth(saved.his)) compute(saved.her, saved.his);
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
    const g = (profile?.gender || "").toLowerCase();
    const iAmHer = g === "female" || g === "f";
    setPeople(iAmHer ? { her: me, his: EMPTY } : { her: EMPTY, his: me });
    setTab(iAmHer ? "his" : "her");
    setReady(true);
    setSheet(true);
  }, [profile, ready, compute, loading, user, profileLoaded, access.loaded, access.locked]);

  // The score counts up as the arc fills from her side towards his.
  const total = res?.match.total ?? 0;
  const [shownNum, setShownNum] = useState(0);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!res) return;
    setArmed(false); setShownNum(0);
    let raf = 0;
    const a = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setArmed(true)); });
    const t0 = performance.now(), dur = 1400;
    let tick = 0, last = 0;
    // a light tick every 4 points as the arc fills, then the verdict lands with
    // the success haptic and the chime
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(res.match.total * e * 2) / 2;
      setShownNum(v);
      if (k < 1 && ticksBetween(last, v, 4) > 0) feel("countTick");
      last = v;
      if (k < 1) tick = requestAnimationFrame(step); else feel("verdict");
    };
    tick = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(raf); cancelAnimationFrame(tick); };
  }, [res]);

  const edit = (k: keyof Person, v: string) => { setNeed(false); setPeople((p) => ({ ...p, [tab]: { ...p[tab], [k]: v } })); };

  const submit = () => {
    if (!hasBirth(people.her) || !hasBirth(people.his)) {
      haptic([10, 40, 10]);
      setNeed(true);
      setTab(!hasBirth(people.her) ? "her" : "his");
      return;
    }
    haptic(12);
    try { localStorage.setItem(STORE, JSON.stringify(people)); } catch { /* storage blocked */ }
    setSheet(false);
    compute(people.her, people.his);
  };

  // The person's own birth details, from their profile.
  const me = (): Person => ({
    name: profile?.name || "",
    dob: profile?.dob || "",
    tob: profile?.tob || "",
    place: profile?.birthplace || "",
  });

  const pickCeleb = (c: Celebrity) => {
    haptic(10);
    setCelebSheet(false);
    setQ("");
    const mine = me();
    if (!hasBirth(mine)) {
      setRes(null); setErr(null);
      setNeedMe(c.name);
      return;
    }
    const { user: side, couple } = celebritySides(profile?.gender, c);
    const them: Person = { name: c.name, dob: c.dob, tob: c.tob ?? "", place: c.place };
    compute(side === "bride" ? mine : them, side === "bride" ? them : mine, { c, couple });
  };

  // Leave the celebrity reading: back to the couple's own match, if there is one.
  const backToOurs = () => {
    haptic(8);
    setShareNote(null);
    if (hasBirth(people.her) && hasBirth(people.his)) compute(people.her, people.his);
    else { setRes(null); setErr(null); setNeedMe(null); }
  };

  const celebText = () => {
    if (!res?.celeb) return "";
    return celebShareText(res.celeb.c.name, res.match.total, verdictWords(res.match.verdict, res.celeb).en);
  };

  const shareSystem = async () => {
    haptic(8);
    const t = celebText();
    if (!t) return;
    const r = await shareViaSystem(t);
    setShareNote(r === "copied" ? (hi ? "संदेश कॉपी हो गया। कहीं भी पेस्ट करके भेजें।" : "Copied. Paste it anywhere to share.") : null);
  };

  const share = async () => {
    haptic(8);
    if (!res) return;
    if (res.celeb) { await shareSystem(); return; }
    const v = VERDICT[res.match.verdict]?.[lang] ?? res.match.verdict;
    const text = hi
      ? `हमारा कुंडली मिलान: 36 में से ${fmtPts(res.match.total)} गुण, ${v}`
      : `Our horoscope match: ${fmtPts(res.match.total)} of 36 points, ${v.toLowerCase()}`;
    try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard?.writeText(text); } catch { /* dismissed */ }
  };

  const downloadPdf = () => {
    if (!res) return;
    haptic(8);
    pdf.download(
      "/api/report/matching",
      { groom: forApi(res.his), bride: forApi(res.her) },
      hi ? "kundli-milan.pdf" : "horoscope-match.pdf",
      hi ? "कुंडली मिलान" : "Horoscope Match",
    );
  };

  const openSheet = () => { haptic(8); setNeed(false); setSheet(true); };

  const m = res?.match;
  const byKoota = new Map(m?.kootas.map((k) => [k.koota, k]) ?? []);
  const nadiHit = !!m && m.nadi.dosha && m.nadi.exception == null;
  const bhakootHit = !!m && m.bhakoot.dosha && !m.bhakoot.cancelled;
  const marsHit = !!m && !m.mangal.pair.compatible;
  const cur = people[tab];
  const celeb = res?.celeb;
  // with a celebrity, the person's own side is "you" when their profile has no name
  const celebIsHis = !!celeb && celebritySides(null, celeb.c).user === "bride";
  const you = hi ? "आप" : "You";
  const herName = m?.bride.name || (celeb ? you : hi ? "वधू" : "Her");
  const hisName = m?.groom.name || (celeb ? you : hi ? "वर" : "Him");
  // in a sentence: a name, else "the bride" / "the groom"
  const herSay = m?.bride.name || (celeb ? you : hi ? "वधू" : "the bride");
  const hisSay = m?.groom.name || (celeb ? you : hi ? "वर" : "the groom");
  // the celebrity's missing time has its own line below
  const noTime = m ? [
    m.bride.approximate && !(celeb && !celebIsHis) ? herSay : null,
    m.groom.approximate && !(celeb && celebIsHis) ? hisSay : null,
  ].filter((x): x is string => !!x) : [];
  const verdict = m ? (verdictWords(m.verdict, celeb)?.[lang] ?? m.verdict) : "";
  const title = celeb && !celeb.couple ? (hi ? "अनुकूलता" : "Compatibility") : (hi ? "कुंडली मिलान" : "Horoscope Match");
  const found = searchCelebrities(q);

  const celebRow = (
    <section className={s.celebs}>
      <h3 className={s.h}>{hi ? "किसी सेलिब्रिटी से मिलान करें" : "Match with a celebrity"}</h3>
      <div className={s.cgrid}>
        {FEATURED.map((c) => (
          <button key={c.id} className={s.ccard} onClick={() => pickCeleb(c)}>
            <span className={s.cimg}>
              {/* the person's photo (Wikimedia Commons, credited in public/celebrities/CREDITS.md); their Moon sign's art if none */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.photo ?? `/rashi/${SIGN_ART[c.moon]}.webp`} alt="" className={c.photo ? s.cphoto : undefined} loading="lazy" />
              <b translate="no">{c.name}</b>
            </span>
          </button>
        ))}
        <button className={`${s.ccard} ${s.cmore}`} onClick={() => { haptic(8); setCelebSheet(true); }}>
          <span className={s.cimg}><ArrowRight size={26} weight="bold" /><b>{hi ? "सभी देखें" : "See all"}</b></span>
        </button>
      </div>
      <p className={s.fun}>{hi ? "सिर्फ़ मनोरंजन के लिए, सार्वजनिक जन्म विवरण पर आधारित।" : "For fun, based on publicly available birth details."}</p>
    </section>
  );

  return (
    <div className={s.root}>
      <div className={s.head}>
        <button className={s.ic} onClick={() => { haptic(8); back(); }} aria-label={hi ? "वापस" : "Back"}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <div className={s.title}>{title}</div>
        <button className={s.ic} onClick={share} aria-label={hi ? "साझा करें" : "Share"}>
          <Iconify icon="solar:share-linear" width={20} height={20} />
        </button>
      </div>

      <div className={`${s.scroll} no-scrollbar screen-bottom`}>
        {access.locked ? (
          <div className={s.lock}><PremiumLock product="matching" /></div>
        ) : m && res && !busy ? (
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
                <img src={`/rashi/${SIGN_ART[m.bride.moon.rashiIndex]}.webp`} alt="" />
                <b translate="no">{herName}</b>
                <span>{SIGN[lang][m.bride.moon.rashiIndex]}</span>
              </div>
              <div className={`${s.who} ${s.right}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/rashi/${SIGN_ART[m.groom.moon.rashiIndex]}.webp`} alt="" />
                <b translate="no">{hisName}</b>
                <span>{SIGN[lang][m.groom.moon.rashiIndex]}</span>
              </div>
              <div className={s.score}>
                <b>{fmtPts(shownNum)}<small>/36</small></b>
                <span>{verdict}</span>
              </div>
            </section>
            {celeb ? (
              <>
                <div className={s.row2}>
                  <button className={s.edit} onClick={() => { haptic(8); setCelebSheet(true); }}>
                    <Iconify icon="solar:user-circle-linear" width={16} height={16} />
                    {hi ? "दूसरा चुनें" : "Choose another"}
                  </button>
                  <button className={s.edit} onClick={backToOurs}>
                    <CaretLeft size={14} weight="bold" />
                    {hi ? "अपने मिलान पर लौटें" : "Back to our match"}
                  </button>
                </div>
                <p className={s.fun}>{hi ? "सिर्फ़ मनोरंजन के लिए, सार्वजनिक जन्म विवरण पर आधारित।" : "For fun, based on publicly available birth details."}</p>
                {celeb.c.tob == null && (
                  <p className={s.note}>
                    {hi
                      ? "इनका जन्म समय सार्वजनिक नहीं है, इसलिए यह आकलन अनुमानित है।"
                      : "Their birth time is not public, so this reading is approximate."}
                  </p>
                )}
                <div className={s.shareRow}>
                  <ShareButton text={celebText} signature={false} />
                  <button className={s.sysShare} onClick={shareSystem}>
                    <Iconify icon="solar:share-linear" width={17} height={17} />
                    {hi ? "शेयर करें" : "Share"}
                  </button>
                </div>
                {shareNote && <p className={s.note}>{shareNote}</p>}
              </>
            ) : (
              <button className={s.edit} onClick={openSheet}>
                <Iconify icon="solar:pen-2-linear" width={16} height={16} />
                {hi ? "विवरण बदलें" : "Change details"}
              </button>
            )}
            {noTime.length > 0 && (
              <p className={s.note}>
                {hi
                  ? `${joinWords(noTime, lang)} का जन्म समय नहीं दिया गया, इसलिए दोपहर का समय माना गया है।`
                  : `No birth time for ${joinWords(noTime, lang)}, so noon was used.`}
              </p>
            )}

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

            {/* the three serious checks: flagged even when the total is high */}
            <h3 className={s.h}>{hi ? "तीन गंभीर जाँच" : "Three serious checks"}</h3>
            <div className={s.checks}>
              <div className={`${s.check} ${nadiHit ? s.hit : ""}`}>
                <i />
                <div>
                  <b>{hi ? "नाड़ी दोष" : "Health-energy clash"}</b>
                  <span>{nadiLine(m, hi)}</span>
                </div>
              </div>
              <div className={`${s.check} ${bhakootHit ? s.hit : ""}`}>
                <i />
                <div>
                  <b>{hi ? "भकूट दोष" : "Moon-sign clash"}</b>
                  <span>{bhakootLine(m, hi)}</span>
                </div>
              </div>
              <div className={`${s.check} ${marsHit ? s.hit : ""}`}>
                <i />
                <div>
                  <b>{hi ? "मंगल दोष" : "Mars check"}</b>
                  <span>{marsLine(m, lang, herSay, hisSay)}</span>
                </div>
              </div>
            </div>

            {celeb ? (
              <button className={s.cta} onClick={() => { haptic(8); setCelebSheet(true); }}>
                <span>{hi ? "किसी और सेलिब्रिटी से मिलान करें" : "Match with another celebrity"}</span>
                <em><ArrowRight size={15} weight="bold" /></em>
              </button>
            ) : (
            <>
            <button className={s.cta} onClick={() => { haptic(10); go("ai", { mode: "jyotishi" }); }}>
              <span>{hi ? "इस मिलान के बारे में ज्योतिषी से पूछें" : "Ask an astrologer about this match"}</span>
              <em><ArrowRight size={15} weight="bold" /></em>
            </button>

            {/* the same match as a PDF to keep, print or send */}
            <PremiumGate product="matching" compact>
              <button className={s.pdf} onClick={downloadPdf} disabled={pdf.busy}>
                <Iconify icon="solar:download-minimalistic-linear" width={19} height={19} />
                <span>{pdf.busy ? (hi ? "रिपोर्ट तैयार हो रही है" : "Preparing your report") : (hi ? "पूरी रिपोर्ट डाउनलोड करें" : "Download full report")}</span>
              </button>
              {pdf.link && (
                <a className={s.pdfLink} href={pdf.link} target="_blank" rel="noopener noreferrer">
                  {hi ? "आपकी रिपोर्ट तैयार है। खोलें" : "Your report is ready. Open it"}
                </a>
              )}
              {pdf.err && <p className={s.need}>{pdf.err}</p>}
            </PremiumGate>

            {celebRow}
            </>
            )}
          </>
        ) : (
          <>
            <p className={s.msg}>
              {busy
                ? (hi ? "दोनों कुंडलियाँ पढ़ी जा रही हैं…" : "Reading both charts…")
                : needMe
                  ? (hi
                    ? `${needMe} से मिलान के लिए अपनी प्रोफ़ाइल में अपनी जन्म तिथि और जन्म स्थान जोड़ें।`
                    : `Add your date and place of birth in your profile to match with ${needMe}.`)
                  : err
                    ? err
                    : (hi ? "मिलान देखने के लिए दोनों का जन्म विवरण भरें।" : "Add both birth details to see your match.")}
            </p>
            {!busy && (needMe ? (
              <button className={s.edit} onClick={() => { haptic(8); go("profile"); }}>
                <Iconify icon="solar:user-circle-linear" width={16} height={16} />
                {hi ? "प्रोफ़ाइल खोलें" : "Open your profile"}
              </button>
            ) : (
              <button className={s.edit} onClick={openSheet}>
                <Iconify icon="solar:pen-2-linear" width={16} height={16} />
                {hi ? "जन्म विवरण भरें" : "Add birth details"}
              </button>
            ))}
            {!busy && celebRow}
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
              onClick={() => setTab(t)}
            >
              {t === "her" ? (hi ? "वधू" : "Her") : (hi ? "वर" : "His")}
            </button>
          ))}
        </div>
        <div className={s.form} key={tab}>
          <label>
            <span>{hi ? "नाम" : "Name"}</span>
            <input value={cur.name} onChange={(e) => edit("name", e.target.value)} autoComplete="off" maxLength={60} />
          </label>
          <label>
            <span>{hi ? "जन्म तिथि" : "Date of birth"}</span>
            <input type="date" value={cur.dob} onChange={(e) => edit("dob", e.target.value)} min="1900-01-01" max={new Date().toISOString().slice(0, 10)} />
          </label>
          <label>
            <span>{hi ? "जन्म समय" : "Time of birth"}</span>
            <input type="time" value={cur.tob} onChange={(e) => edit("tob", e.target.value)} />
          </label>
          <label>
            <span>{hi ? "जन्म स्थान" : "Place of birth"}</span>
            <PlaceInput value={cur.place} onChange={(v) => edit("place", v)} maxLength={120} hi={hi} />
          </label>
        </div>
        {need && (
          <p className={s.need}>{hi ? "दोनों की जन्म तिथि और जन्म स्थान भरें।" : "Add the date and place of birth for both."}</p>
        )}
        <button className={`${s.cta} ${s.go}`} onClick={submit}>
          <span>{hi ? "हमारा मिलान देखें" : "See our match"}</span>
          <em><ArrowRight size={15} weight="bold" /></em>
        </button>
      </BottomSheet>

      {/* every celebrity, with a search */}
      <BottomSheet open={celebSheet} onClose={() => { setCelebSheet(false); setQ(""); }}>
        <b className={s.sheetTitle}>{hi ? "किसी सेलिब्रिटी से मिलान करें" : "Match with a celebrity"}</b>
        <p className={s.fun}>{hi ? "सिर्फ़ मनोरंजन के लिए, सार्वजनिक जन्म विवरण पर आधारित।" : "For fun, based on publicly available birth details."}</p>
        <div className={s.form}>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={hi ? "नाम खोजें" : "Search by name"}
            aria-label={hi ? "नाम खोजें" : "Search by name"}
            autoComplete="off"
            maxLength={40}
          />
        </div>
        <div className={`${s.clist} no-scrollbar`}>
          {found.map((c) => (
            <button key={c.id} className={s.crow} onClick={() => pickCeleb(c)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.photo ?? `/rashi/${SIGN_ART[c.moon]}.webp`} alt="" className={c.photo ? s.crowPhoto : undefined} loading="lazy" />
              <div>
                <b translate="no">{c.name}</b>
              </div>
              <ArrowRight size={15} weight="bold" />
            </button>
          ))}
          {found.length === 0 && (
            <p className={s.note}>{hi ? "इस नाम से कोई नहीं मिला।" : "No one found by that name."}</p>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}

export default MatchScreen;
