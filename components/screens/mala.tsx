"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowCounterClockwise, ArrowUUpLeft, CaretDown, CaretLeft, Check, Pause, Play, SpeakerHigh, SpeakerSlash,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { MANTRAS } from "@/lib/demo";
import { useCatalog, getMantras } from "@/lib/catalog";
import { startAmbient, stopAmbient, setAmbientMuted, ting } from "@/lib/sound";
import { soundAllowed } from "@/lib/feel-settings";
import { showMalaComplete } from "@/lib/feel";
import { ShareButton } from "../share-button";
import { japaText } from "@/lib/share-text";
import s from "./mala.module.css";

const TARGET = 108;
const QUARTER = 27;
const AUTO_MS = 1900;

type MalaKey = "rudraksha" | "tulsi" | "sphatik";
const MALAS: { key: MalaKey; en: string; hi: string }[] = [
  { key: "rudraksha", en: "Rudraksha", hi: "रुद्राक्ष" },
  { key: "tulsi", en: "Tulsi", hi: "तुलसी" },
  { key: "sphatik", en: "Sphatik", hi: "स्फटिक" },
];
// Where the beads sit inside each mala picture, measured from the artwork:
// [width, height, centre x, centre y, radius just inside the bead ring].
const GEO: Record<MalaKey, [number, number, number, number, number]> = {
  rudraksha: [800, 824, 400, 430, 294],
  tulsi: [800, 851, 398, 448, 303],
  sphatik: [800, 860, 398, 454, 300],
};

const DEITY_HI: Record<string, string> = {
  Krishna: "श्री कृष्ण", Surya: "सूर्य देव", Shiva: "शिव", Hanuman: "हनुमान", Ganesha: "गणेश",
  Durga: "माँ दुर्गा", Lakshmi: "माँ लक्ष्मी", Vishnu: "श्री विष्णु", Ram: "श्री राम",
  Saraswati: "माँ सरस्वती", Shani: "शनि देव", Kartikeya: "कार्तिकेय", Gayatri: "माँ गायत्री",
};

// A soft wooden "tok" for every bead: short enough to follow with eyes closed.
let tokCtx: AudioContext | null = null;
function tok() {
  if (typeof window === "undefined" || !soundAllowed()) return;
  try {
    if (!tokCtx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      tokCtx = new C();
    }
    const c = tokCtx;
    if (c.state === "suspended") void c.resume().catch(() => undefined);
    const tone = (freq: number, dur: number, gain: number, type: OscillatorType) => {
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    tone(430, 0.09, 0.22, "triangle");
    tone(860, 0.05, 0.06, "sine");
  } catch { /* audio unavailable */ }
}

const shortMantra = (name: string) => name.replace(/ ?(Maha Mantra|Mantra)$/i, "");

export function MalaScreen() {
  const { back, addJapa, addPunya, haptic, lang, screen, japaToday, japaLifetime, streak } = useApp();
  const hi = lang === "hi";
  const t = (en: string, h: string) => (hi ? h : en);
  const params = screen.params as { mantraId?: string } | undefined;
  const mantras = useCatalog(getMantras, MANTRAS);

  const [mantraId, setMantraId] = useState(params?.mantraId || mantras[0].id);
  const mantra = mantras.find((m) => m.id === mantraId) ?? mantras[0];
  const [mala, setMala] = useState<MalaKey>("rudraksha");
  const [count, setCount] = useState(0);
  const [auto, setAuto] = useState(false);
  const [done, setDone] = useState(false);
  const [sound, setSound] = useState(true);
  const [sheet, setSheet] = useState(false);

  const countRef = useRef(0);
  const soundRef = useRef(true);
  const holding = useRef(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const pingRef = useRef<HTMLElement>(null);

  // the mala you last used
  useEffect(() => {
    try {
      const v = localStorage.getItem("divasya-mala");
      if (v === "rudraksha" || v === "tulsi" || v === "sphatik") setMala(v);
    } catch { /* storage off */ }
  }, []);

  // quiet ambient bed while you chant; the speaker mutes it
  useEffect(() => {
    startAmbient();
    const unlock = () => { startAmbient(); setAmbientMuted(!soundRef.current); };
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      stopAmbient();
    };
  }, []);

  function setN(n: number) { countRef.current = n; setCount(n); }

  function chant() {
    const n = countRef.current + 1;
    addJapa(1);
    imgRef.current?.animate(
      [{ transform: "none" }, { transform: "scale(.975) rotate(-1.2deg)", offset: 0.4 }, { transform: "none" }],
      { duration: 280, easing: "ease" },
    );
    pingRef.current?.animate(
      [{ boxShadow: "0 0 0 0 rgba(91,46,166,.25)" }, { boxShadow: "0 0 0 24px rgba(91,46,166,0)" }],
      { duration: 550, easing: "ease-out" },
    );
    if (n >= TARGET) {
      // the full-screen moment: the ring completes, the temple bell (when the
      // shrine's speaker is on), +11 Punya counting. Shown before the Punya is
      // added, so a Punya milestone it crosses follows it.
      showMalaComplete({ punya: 11, src: `/mala/${mala}.webp`, sound: soundRef.current });
      addPunya(11, "mala-complete");
      setN(0);
      setDone(true);
      setAuto(false);
      return;
    }
    if (n % QUARTER === 0) {
      haptic([40, 70, 40]);
      if (soundRef.current) ting();
    } else {
      haptic([28]);
      if (soundRef.current) tok();
    }
    setDone(false);
    setN(n);
  }

  // "Count for me": one bead every 1.9 s; a finger resting on the mala holds it
  const chantRef = useRef(chant);
  chantRef.current = chant;
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => { if (!holding.current) chantRef.current(); }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [auto]);

  function oneBack() { haptic(6); setDone(false); setN(Math.max(0, countRef.current - 1)); }
  function restart() { setAuto(false); setDone(false); setN(0); }
  function toggleAuto() { haptic(8); startAmbient(); setAuto((a) => !a); }
  function toggleSound() {
    const next = !sound;
    soundRef.current = next;
    setSound(next);
    if (next) startAmbient();
    setAmbientMuted(!next);
    haptic(6);
  }
  function pickMala(k: MalaKey) {
    setMala(k);
    try { localStorage.setItem("divasya-mala", k); } catch { /* storage off */ }
    restart();
    haptic(10);
  }
  function pickMantra(id: string) {
    setMantraId(id);
    restart();
    haptic(12);
    setSheet(false);
  }

  const [gw, gh, cx, cy, r] = GEO[mala];
  const C = 2 * Math.PI * r;
  const label = count === 0
    ? t("Tap to begin", "गिनना शुरू करने के लिए दबाएँ")
    : count % QUARTER === 0
      ? t(`${count / QUARTER} of 4 quarters`, `4 में से ${count / QUARTER} चौथाई`)
      : t(`of ${TARGET}`, `${TARGET} में से`);
  const mantraText = (m: { name: string; deva: string }) => (hi ? m.deva : shortMantra(m.name));
  const forDeity = (d: string) => (hi ? (DEITY_HI[d] ? `${DEITY_HI[d]} के लिए` : "") : `For ${d}`);
  const sheetStyle = { "--sheet-bg": "#fff", "--sheet-grab": "#E4D8FB", "--sheet-scrim": "rgba(30,16,50,.4)" } as CSSProperties;

  return (
    <div className={s.screen}>
      {/* the Pichwai lotus pond: bottom-anchored, its top melting into the sky */}
      <div className={s.pond} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/artwork/mala-pichwai.webp" alt="" />
      </div>

      <div className={s.head}>
        <button className={s.ic} onClick={() => { setAuto(false); back(); }} aria-label={t("Back", "वापस")}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <h1 className={`${s.title} ${hi ? "font-deva" : ""}`}>{t("Mala Jaap", "माला जाप")}</h1>
        <button className={s.ic} onClick={toggleSound} aria-label={sound ? t("Sound on", "ध्वनि चालू") : t("Sound off", "ध्वनि बंद")}>
          {sound ? <SpeakerHigh size={21} /> : <SpeakerSlash size={21} />}
        </button>
      </div>

      <button className={`${s.ask} ${hi ? "font-deva" : ""}`} onClick={() => { haptic(8); setSheet(true); }}>
        <span>{mantraText(mantra)}</span>
        <CaretDown size={14} weight="bold" className={s.car} />
      </button>

      <div
        className={`${s.mala} ${japaToday > 0 ? s.roomy : ""}`}
        role="button"
        tabIndex={0}
        aria-label={t("Tap to count", "गिनने के लिए दबाएँ")}
        onClick={chant}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chant(); } }}
        onPointerDown={() => { holding.current = true; }}
        onPointerUp={() => { holding.current = false; }}
        onPointerCancel={() => { holding.current = false; }}
        onPointerLeave={() => { holding.current = false; }}
      >
        <svg className={s.ring} viewBox={`0 0 ${gw} ${gh}`} aria-hidden>
          <circle className={s.track} cx={cx} cy={cy} r={r} />
          <circle
            className={s.arc} cx={cx} cy={cy} r={r}
            transform={`rotate(-90 ${cx} ${cy})`}
            strokeDasharray={C}
            strokeDashoffset={C * (1 - count / TARGET)}
          />
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imgRef} src={`/mala/${mala}.webp`} alt="" draggable={false} />
        <i ref={pingRef} className={s.ping} />
        <span className={s.count}>
          <b>{count}</b>
          <small className={hi ? "font-deva" : undefined}>{label}</small>
        </span>
        {done && (
          <span className={`${s.done} ${hi ? "font-deva" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/spot/mala-done.webp" alt="" />
            <b>{t("Mala complete", "माला पूर्ण")}</b>
            <em>{t("+11 punya", "+11 पुण्य")}</em>
          </span>
        )}
      </div>

      <div className={`${s.ctrl} ${hi ? "font-deva" : ""}`}>
        <button className={s.small} onClick={oneBack}>
          <i><ArrowUUpLeft size={20} weight="bold" /></i>
          <span>{t("One back", "एक पीछे")}</span>
        </button>
        <button className={`${s.auto} ${auto ? s.on : ""}`} onClick={toggleAuto}>
          <i>{auto ? <Pause size={24} weight="fill" /> : <Play size={24} weight="fill" />}</i>
          <span>{auto ? t("Pause", "रोकें") : t("Count for me", "अपने आप गिनें")}</span>
        </button>
        <button className={s.small} onClick={() => { haptic(8); restart(); }}>
          <i><ArrowCounterClockwise size={20} /></i>
          <span>{t("Start again", "फिर से शुरू")}</span>
        </button>
      </div>

      {/* once there is japa today, it can be shared; the mala gives up the room */}
      {japaToday > 0 && (
        <ShareButton
          className={s.share}
          text={() => japaText({ today: japaToday, streak, lifetime: japaLifetime, mantra: mantraText(mantra), lang: hi ? "hi" : "en" })}
        />
      )}

      <BottomSheet open={sheet} onClose={() => setSheet(false)} style={sheetStyle} className={s.sheetbox}
        title={<span className={hi ? "font-deva" : undefined}>{t("Your chanting", "आपका जाप")}</span>}>
        <div className={s.malas}>
          {MALAS.map((m) => (
            <button key={m.key} className={`${s.mpick} ${m.key === mala ? s.on : ""}`} onClick={() => pickMala(m.key)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <i><img src={`/mala/${m.key}.webp`} alt="" /></i>
              <span className={hi ? "font-deva" : undefined}>{hi ? m.hi : m.en}</span>
            </button>
          ))}
        </div>
        <div className={`${s.opts} no-scrollbar`}>
          {mantras.map((m) => {
            const on = m.id === mantra.id;
            const sub = forDeity(m.deity);
            return (
              <button key={m.id} className={`${s.opt} ${on ? s.on : ""}`} onClick={() => pickMantra(m.id)}>
                <span>
                  <b className={hi ? "font-deva" : undefined}>{mantraText(m)}</b>
                  {sub && <small className={hi ? "font-deva" : undefined}>{sub}</small>}
                  {on && (hi ? m.meaning_hi : m.meaning) && (
                    <small className={hi ? "font-deva" : undefined} style={{ display: "block", marginTop: 4, lineHeight: 1.45, color: "#1C1C1E" }}>{hi ? m.meaning_hi : m.meaning}</small>
                  )}
                </span>
                <Check size={18} weight="bold" className={s.tick} />
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}
