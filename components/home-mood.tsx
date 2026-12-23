"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { portalRoot } from "./portal-root";
import { motion, AnimatePresence } from "framer-motion";
import { useApp, type ScreenName } from "./app-context";
import { reduced } from "@/lib/motion";
import { useUserCoords } from "@/lib/user-coords";
import dynamic from "next/dynamic";
import { SpaceDiveFlat } from "./mood/space-dive-flat";
import { MoodAnalysis } from "./mood/mood-analysis";
import { webglOk } from "./mood/app-open";
import { logCheckIn } from "./mood/signals";
import { homeFonts } from "./fonts/home";
import s from "./screens/home.module.css";

// three.js loads only when Set my mood is pressed (fetched on the press, before the tap ends)
const loadDive = () => import("./mood/space-dive");
const SpaceDive = dynamic(() => loadDive().then((m) => m.SpaceDive), { ssr: false });

/**
 * "How is your mind today?" — a mood check-in on home that turns the app
 * towards how the person actually feels. Pick a mood (button → bottom sheet)
 * and the section answers with a line of guidance and the practices that fit
 * it: a mantra on the mala, a devta to talk to, a reading, an aarti. The
 * choice holds for the day and asks again tomorrow.
 *
 * Set my mood opens into space (components/mood/space-dive, or the flat dive
 * without WebGL or with reduced motion), lands on Mood Analysis (the signals
 * kept with each check-in), and then asks for the mood.
 */
type Lang = "en" | "hi";
type Action = { label: Record<Lang, string>; to: ScreenName; params?: Record<string, string>; deity?: string };
type Mood = {
  id: string;
  name: Record<Lang, string>;
  line: Record<Lang, string>;
  tint: [string, string];
  actions: Action[];
};

const MOODS: Mood[] = [
  {
    id: "peaceful",
    name: { en: "Peaceful", hi: "शांत" },
    line: {
      en: "Hold on to this stillness. A few rounds of Om Namah Shivaya keep the mind anchored through the day.",
      hi: "इस शांति को थामे रखिए। ॐ नमः शिवाय की कुछ मालाएँ पूरे दिन मन को स्थिर रखेंगी।",
    },
    tint: ["#2E4A7A", "#14284A"],
    actions: [
      { label: { en: "Chant Om Namah Shivaya", hi: "ॐ नमः शिवाय जपें" }, to: "mala", params: { mantraId: "shiva" } },
      { label: { en: "Offer aarti in My Mandir", hi: "मेरा मंदिर में आरती करें" }, to: "mandir" },
    ],
  },
  {
    id: "anxious",
    name: { en: "Anxious", hi: "बेचैन" },
    line: {
      en: "Fear loosens when the breath slows. Sit with Hanuman, chant slowly, and let each bead carry a worry away.",
      hi: "साँस धीमी हो तो भय ढीला पड़ता है। हनुमान जी के साथ बैठिए, धीरे जपिए, हर मनका एक चिंता ले जाए।",
    },
    tint: ["#B4461C", "#6E1F0C"],
    actions: [
      { label: { en: "Chant the Hanuman mantra", hi: "हनुमान मंत्र जपें" }, to: "mala", params: { mantraId: "hanuman" } },
      { label: { en: "Talk to Hanuman", hi: "हनुमान जी से बात करें" }, to: "ai", params: { mode: "deity" }, deity: "hanuman" },
    ],
  },
  {
    id: "sad",
    name: { en: "Low", hi: "उदास" },
    line: {
      en: "Joy and sorrow come and go like winter and summer, says Krishna (Gita 2.14). This too will pass. You are not alone in it.",
      hi: "सुख और दुःख सर्दी-गर्मी की तरह आते-जाते हैं, कहते हैं कृष्ण (गीता 2.14)। यह भी बीत जाएगा। आप अकेले नहीं हैं।",
    },
    tint: ["#3B4C8C", "#1C2556"],
    actions: [
      { label: { en: "Talk to Krishna", hi: "कृष्ण से बात करें" }, to: "ai", params: { mode: "deity" }, deity: "krishna" },
      { label: { en: "Read today's Gita verse", hi: "आज का गीता श्लोक पढ़ें" }, to: "gita" },
    ],
  },
  {
    id: "grateful",
    name: { en: "Grateful", hi: "कृतज्ञ" },
    line: {
      en: "Gratitude is the first offering. Light a lamp, say thank you, and let Goddess Lakshmi's grace stay in your home.",
      hi: "कृतज्ञता ही पहला अर्पण है। एक दीया जलाइए, धन्यवाद कहिए, माँ लक्ष्मी की कृपा घर में बनी रहे।",
    },
    tint: ["#A87A1E", "#5E3F08"],
    actions: [
      { label: { en: "Light a lamp in My Mandir", hi: "मेरा मंदिर में दीया जलाएँ" }, to: "mandir" },
      { label: { en: "Chant the Lakshmi mantra", hi: "लक्ष्मी मंत्र जपें" }, to: "mala", params: { mantraId: "lakshmi" } },
    ],
  },
  {
    id: "confused",
    name: { en: "Unsure", hi: "उलझन में" },
    line: {
      en: "Every clear path begins with Ganesha. Ask your question; clarity follows the one who asks.",
      hi: "हर स्पष्ट मार्ग गणेश जी से शुरू होता है। अपना प्रश्न पूछिए, पूछने वाले को स्पष्टता मिलती है।",
    },
    tint: ["#5B2160", "#2E0F32"],
    actions: [
      { label: { en: "Ask the AI Jyotishi", hi: "AI ज्योतिषी से पूछें" }, to: "ai" },
      { label: { en: "Chant the Ganesha mantra", hi: "गणेश मंत्र जपें" }, to: "mala", params: { mantraId: "ganesha" } },
    ],
  },
  {
    id: "energetic",
    name: { en: "Energetic", hi: "उत्साहित" },
    line: {
      en: "Put this fire to good use. Begin with the Gayatri mantra and carry its light into everything you do today.",
      hi: "इस ऊर्जा को सही दिशा दीजिए। गायत्री मंत्र से शुरुआत कीजिए और उसका प्रकाश आज के हर काम में ले जाइए।",
    },
    tint: ["#0F4F49", "#062B27"],
    actions: [
      { label: { en: "Chant the Gayatri mantra", hi: "गायत्री मंत्र जपें" }, to: "mala", params: { mantraId: "gayatri" } },
      { label: { en: "Continue your journey", hi: "अपनी यात्रा जारी रखें" }, to: "journeys" },
    ],
  },
];

const KEY = "divasya:mood";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function HomeMood() {
  const { lang, go, haptic, setDeity } = useApp();
  const [moodId, setMoodId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // the sheet's second step: the picked mood's guidance and its two practices
  const [shown, setShown] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  // the Set my mood flow: the dive into space, then Mood Analysis, then the mood sheet
  const [stage, setStage] = useState<"idle" | "dive" | "analysis">("idle");
  const [flat, setFlat] = useState(false);
  const [from, setFrom] = useState<DOMRect | null>(null);
  const setBtn = useRef<HTMLButtonElement>(null);
  const coords = useUserCoords();

  useEffect(() => {
    setMounted(true);
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (v?.date === today()) setMoodId(v.id);
    } catch {}
  }, []);

  function pick(id: string) {
    haptic(8);
    setMoodId(id);
    setShown(id);
    try { localStorage.setItem(KEY, JSON.stringify({ id, date: today() })); } catch {}
    void logCheckIn(id, today(), coords);
  }

  function startFlow() {
    haptic("light");
    setFrom(setBtn.current?.getBoundingClientRect() ?? null);
    setFlat(!webglOk() || reduced());
    setStage("dive");
  }

  function close() { setOpen(false); setShown(null); }

  const mood = MOODS.find((m) => m.id === moodId);
  const showing = MOODS.find((m) => m.id === shown);
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en);

  return (
    <section className={s.sec}>
      {/* the whole card is the button: Set my mood opens into space; once a mood
          is set it opens the moods again, to change it */}
      <button
        ref={setBtn}
        className={s.mood}
        onPointerDown={() => { if (!mood) void loadDive(); }}
        onClick={() => { if (mood) { haptic(6); setOpen(true); } else startFlow(); }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.moodMoon} src="/cosmic/moon-full.webp" alt="" />
        <span className={s.moodBody}>
          <b>
            {mood
              ? t(`Feeling ${mood.name.en.toLowerCase()} today`, `आज मन ${mood.name.hi} है`)
              : t("How is your mind today?", "आज आपका मन कैसा है?")}
          </b>
          <span className={`${s.cap} ${s.white}`}>{mood ? t("Change my mood", "मन बदलें") : t("Set my mood", "मेरा मन चुनें")}</span>
        </span>
      </button>

      {/* Set my mood: the dive into space, then Mood Analysis */}
      {mounted && stage !== "idle" &&
        createPortal(
          stage === "dive" ? (
            flat ? (
              <SpaceDiveFlat key="flat" from={from} onDone={() => setStage("analysis")} />
            ) : (
              <SpaceDive key="gl" from={from} onDone={() => setStage("analysis")} onFail={() => setFlat(true)} />
            )
          ) : (
            <MoodAnalysis onDone={() => { setStage("idle"); setOpen(true); }} />
          ),
          portalRoot()
        )}

      {/* the moods, then the picked mood's guidance: a night sheet over everything */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                className={`${s.sheetBack} ${homeFonts}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={close}
                data-i18n-new
              >
                <motion.div
                  className={s.sheet}
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {showing ? (
                    <>
                      <h2 className={lang === "hi" ? "font-deva" : undefined}>{showing.name[lang]}</h2>
                      <p className={lang === "hi" ? "font-deva" : undefined}>{showing.line[lang]}</p>
                      <div className={s.acts2}>
                        {showing.actions.map((a, i) => (
                          <button
                            key={a.label.en}
                            className={i === 0 ? s.actMain : s.actGhost}
                            onClick={() => { haptic(6); close(); if (a.deity) setDeity(a.deity); go(a.to, a.params); }}
                          >
                            {a.label[lang]}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className={lang === "hi" ? "font-deva" : undefined}>{t("How is your mind today?", "आज आपका मन कैसा है?")}</h2>
                      <div className={s.moods}>
                        {MOODS.map((m) => (
                          <button key={m.id} className={m.id === moodId ? s.picked : undefined} onClick={() => pick(m.id)}>
                            {m.name[lang]}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          portalRoot()
        )}
    </section>
  );
}
