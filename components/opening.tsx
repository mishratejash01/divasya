"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { play, hapticAt, reduced, type PlayOptions } from "@/lib/motion";
import s from "./opening.module.css";

/**
 * The opening (design-preview/incoming/opening-v2.html). One story in five
 * beats, every move a physical spring, each beat overlapping the next:
 *
 *   0  the sky opens out of black (stars by night)
 *   1  the diya rises and its flame catches            haptic at 600 ms
 *   2  by night the moon surfaces from soft focus; by day the sun rises
 *   3  the zodiac turns into place around it
 *   4  the sky folds into the Divasya emblem, the moon  haptic at 2510 ms
 *      sinking into the eye as its pupil
 *   5  the name passes through seven scripts of India,
 *      then settles as the wordmark                     haptic at W0 + 120 ms
 *
 * Day (6:00 to 17:59 local) is dawn: deep kumkum to saffron, the sun rising.
 * Nothing moves until the art is decoded; OPENING_MS counts from there. The
 * exit (a zoom through the emblem) is the AnimatePresence exit of the root.
 */

const ART = "/opening";
const M = 2250; // the fold into the emblem
const N0 = M + 700; // the first script
const STEP = 270; // one script to the next
const SCRIPTS: [string, string][] = [
  ["दिवस्य", "Noto Serif Devanagari"],
  ["দিবস্য", "Noto Serif Bengali"],
  ["દિવસ્ય", "Noto Serif Gujarati"],
  ["திவஸ்ய", "Noto Serif Tamil"],
  ["దివస్య", "Noto Serif Telugu"],
  ["ದಿವಸ್ಯ", "Noto Serif Kannada"],
  ["ദിവസ്യ", "Noto Serif Malayalam"],
];
const W0 = N0 + SCRIPTS.length * STEP + 40; // the wordmark
/** From the moment the art is ready until the app should take over (the exit zoom then plays). */
export const OPENING_MS = W0 + 1100;

// emblem pieces: where each sits on its 1120 canvas, so it grows from its own centre
const C: Record<string, [number, number]> = { sun: [561, 124], book: [1005, 562], lotus: [562, 1007], glass: [115, 561], eye: [560, 559] };
const PH: [number, number][] = [[560, 236], [776, 316], [873, 439], [874, 676], [769, 798], [559, 878], [345, 798], [247, 677], [247, 439], [350, 317]];
const pct = ([x, y]: [number, number]) => `${(x / 11.2).toFixed(2)}% ${(y / 11.2).toFixed(2)}%`;
const NODES = ["sun", "book", "lotus", "glass"] as const;

export const OPENING_ASSETS = [
  "scene0.webp", "scene1.webp", "scene3.webp", "rings.webp", "wheel.webp", "eye.webp",
  ...NODES.map((k) => `${k}.webp`), "diya-body.png", "diya-flame.png",
  ...PH.map((_, i) => `moon${i}.webp`),
].map((f) => `${ART}/${f}`);

// stars: a fixed scatter (a seeded generator, so render stays pure)
const STARS = (() => {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 46 }, () => {
    const left = r() * 100, top = r() * 62, big = r() < 0.16;
    return { left, top, big, o: big ? 0.75 + r() * 0.2 : 0.22 + r() * 0.35 };
  });
})();

export const isDayNow = () => { const h = new Date().getHours(); return h >= 6 && h < 18; };

/** Whether the opening should play this launch: once per session. */
export function openingPending(): boolean {
  try { return sessionStorage.getItem("divasya:intro-played") !== "1"; } catch { return true; }
}

// the seven names in their own typefaces, only the glyphs they need
const FONT_TEXT = [...new Set(SCRIPTS.map(([t]) => t).join(""))].join("");
const FONT_URL =
  "https://fonts.googleapis.com/css2?" +
  SCRIPTS.map(([, f]) => `family=${f.replace(/ /g, "+")}:wght@500`).join("&") +
  `&display=swap&text=${encodeURIComponent(FONT_TEXT)}`;

function loadFonts(): Promise<void> {
  return new Promise<void>((done) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_URL;
    link.onload = () => {
      Promise.all(SCRIPTS.map(([t, f]) => document.fonts.load(`500 34px "${f}"`, t).catch(() => [])))
        .then(() => done(), () => done());
    };
    link.onerror = () => done(); // the system's own fonts for these scripts stand in
    document.head.appendChild(link);
  });
}

let decoded: Promise<void> | null = null;

/** Fetches and decodes the opening's art and type, once (nothing if it has played this session). */
export function preloadOpening(): Promise<void> {
  if (typeof window === "undefined" || !openingPending()) return Promise.resolve();
  if (!decoded) {
    decoded = Promise.all([
      ...OPENING_ASSETS.map((src) => {
        const img = new Image();
        img.src = src;
        return img.decode().catch(() => undefined);
      }),
      loadFonts(),
    ]).then(() => undefined);
  }
  return decoded;
}

/** Resolves once the opening is ready to play, or after `capMs` on a slow network. */
export function openingReady(capMs = 3000): Promise<void> {
  return Promise.race([preloadOpening(), new Promise<void>((r) => window.setTimeout(r, capMs))]);
}

/** What shows while the session loads: the black the opening opens out of. */
export function OpeningSplash() {
  useEffect(() => { preloadOpening(); }, []);
  return <div className="fixed inset-0 z-[200]" style={{ background: "#000" }} />;
}

export function Opening() {
  const root = useRef<HTMLDivElement>(null);
  const [day] = useState(isDayNow);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const anims: Animation[] = [];
    const cancels: (() => void)[] = [];
    let alive = true;
    const $ = (p: string) => el.querySelector<HTMLElement>(`[data-p="${p}"]`)!;
    const $$ = (p: string) => [...el.querySelectorAll<HTMLElement>(`[data-p="${p}"]`)];
    const A = (node: Element, frames: Keyframe[], o: PlayOptions) => { anims.push(play(node, frames, o)); };

    openingReady().then(() => {
      if (!alive) return;
      const night = !day;
      const stage = $("stage");
      const emblem = $("emblem");
      const E = (k: string) => emblem.querySelector<HTMLElement>(`[data-k="${k}"]`)!;

      if (reduced()) {
        // no movement: the finished emblem simply appears
        A(stage, [{ opacity: 0 }, { opacity: 1 }], { dur: 300 });
        [...emblem.children, $("word")].forEach((n) => A(n, [{ opacity: 0 }, { opacity: 1 }], { dur: 300 }));
        return;
      }

      // 0 · the night opens out of black
      A(stage, [{ opacity: 0 }, { opacity: 1 }], { dur: 420, ease: "out" });
      if (night) $$("star").forEach((st, i) =>
        A(st, [{ opacity: 0 }, { opacity: Number(st.dataset.o), offset: 1 }], { at: 120 + i * 16, dur: 900, ease: "out" }));

      // 1 · the diya rises into place, then the flame catches
      A($("diya-body"), [{ opacity: 0, transform: "translateY(26px) scale(.94)" }, { opacity: 1, transform: "none" }], { at: 140, spring: [0.6, 0.86] });
      cancels.push(hapticAt("light", 600), hapticAt("medium", M + 260));
      A($("flame"), [{ opacity: 0, transform: "scale(.18, .04)" }, { opacity: 1, transform: "scale(1, 1)" }], { at: 560, spring: [0.42, 0.55] });
      // a living flame: slow, uneven, never mechanical
      A($("flame-img"), [
        { transform: "scaleY(1) skewX(0deg)" }, { transform: "scaleY(1.05) skewX(-1.2deg)", offset: 0.3 },
        { transform: "scaleY(.97) skewX(.8deg)", offset: 0.55 }, { transform: "scaleY(1.03) skewX(-.5deg)", offset: 0.8 },
        { transform: "scaleY(1) skewX(0deg)" }], { at: 1100, dur: 1700, ease: "ease-in-out", loop: true });

      // 2 · by night the moon surfaces from soft focus; by day the sun rises from the horizon
      const moon = $("moon");
      if (night) A(moon, [{ opacity: 0, transform: "scale(.86)", filter: "blur(14px)" }, { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }], { at: 780, spring: [0.75, 0.92] });
      else A(moon, [{ transform: "translateY(70vh) scale(.92)" }, { transform: "translateY(0) scale(1)" }], { at: 180, spring: [1.15, 1] });

      // 3 · the zodiac turns into place around it, and keeps turning, slowly
      const zod = $("zod");
      A(zod, [{ opacity: 0, transform: "scale(1.14) rotate(-34deg)" }, { opacity: 1, transform: "scale(1) rotate(0deg)" }], { at: night ? 1060 : 1250, spring: [0.95, 0.9] });
      A($("spin"), [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { at: 1060, dur: 120000, ease: "linear", loop: true });

      // 4 · the sky folds into the emblem: the wheel hands over to the emblem's
      //     ring at the same size, the moon sinks into the eye, the eye opens
      A($("diya"), [{ opacity: 1, transform: "translateX(-50%) translateY(0)" }, { opacity: 0, transform: "translateX(-50%) translateY(34px)" }], { at: M - 60, dur: 420, ease: "in" });
      if (night) A($("stars"), [{ opacity: 1 }, { opacity: 0.45 }], { at: M, dur: 700, ease: "out" });
      // (opacity and scale only here: a blur over the whole wheel is costly on phones)
      A(zod, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.9)" }], { then: true, at: M, dur: 520, ease: "cubic-bezier(.4,0,.2,1)" });
      ["rings", "wheel"].forEach((k, i) =>
        A(E(k), [{ opacity: 0, transform: "scale(1.07) rotate(12deg)" }, { opacity: 1, transform: "scale(1) rotate(0deg)" }], { at: M + 40 + i * 70, spring: [0.62, 0.88] }));
      // the moon we followed becomes the eye's pupil: it never leaves the screen
      A(moon, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-3.4%) scale(.47)" }], { then: true, at: M, spring: [0.6, 0.9] });
      A(E("eye"), [{ opacity: 0, transform: "scaleY(.06)" }, { opacity: 1, transform: "scaleY(1)" }], { at: M + 230, spring: [0.5, 0.76] });
      NODES.forEach((k, i) =>
        A(E(k), [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1)" }], { at: M + 180 + i * 60, spring: [0.42, 0.62] }));
      $$("phase").forEach((img, i) =>
        A(img, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1)" }], { at: M + 300 + i * 36, spring: [0.38, 0.7] }));

      // 5 · the name passes through the languages of India, then settles as the wordmark
      $$("name").forEach((n, i) => {
        // in, hold, out: each leg has its own curve (decelerate in, accelerate out)
        A(n, [
          { opacity: 0, transform: "translateY(8px)", filter: "blur(5px)", easing: "cubic-bezier(.2,.8,.2,1)" },
          { opacity: 1, transform: "translateY(0)", filter: "blur(0px)", offset: 0.3 },
          { opacity: 1, transform: "translateY(0)", filter: "blur(0px)", offset: 0.68, easing: "cubic-bezier(.5,0,.8,.4)" },
          { opacity: 0, transform: "translateY(-6px)", filter: "blur(5px)" }], { at: N0 + i * STEP, dur: STEP * 1.55, ease: "linear" });
      });
      A($("word"), [
        { opacity: 0, transform: "translateX(-50%) translateY(8px) scale(.96)", filter: "blur(6px)" },
        { opacity: 1, transform: "translateX(-50%) translateY(0) scale(1)", filter: "blur(0px)" }], { at: W0, spring: [0.55, 0.9] });
      cancels.push(hapticAt("light", W0 + 120));
    });

    return () => {
      alive = false;
      anims.forEach((a) => a.cancel());
      cancels.forEach((c) => c());
    };
  }, [day]);

  return (
    <motion.div
      ref={root}
      className={s.root}
      role="img"
      aria-label="Divasya"
      initial={false}
      // the app opens: an iOS zoom through the emblem
      exit={{ opacity: 0, scale: 1.08 }}
      transition={{ duration: 0.52, ease: [0.32, 0.72, 0, 1] }}
    >
      <div data-p="stage" className={`${s.stage} ${day ? s.day : ""}`}>
        <div data-p="stars" className={`${s.layer} ${s.stars}`}>
          {STARS.map((st, i) => (
            <i key={i} data-p="star" data-o={st.o.toFixed(2)} className={st.big ? s.big : undefined}
              style={{ left: `${st.left.toFixed(2)}%`, top: `${st.top.toFixed(2)}%` }} />
          ))}
        </div>

        <div className={s.orb}>
          <div data-p="spin" className={s.spin}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-p="zod" className={`${s.fill} ${s.zod}`} src={`${ART}/scene1.webp`} alt="" />
          </div>
          <div data-p="emblem" className={`${s.layer} ${s.emblem}`}>
            {(["rings", "wheel", ...NODES] as string[]).map((k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={k} data-k={k} className={s.fill} src={`${ART}/${k}.webp`} alt=""
                style={C[k] ? { transformOrigin: pct(C[k]) } : undefined} />
            ))}
            {PH.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} data-p="phase" className={s.fill} src={`${ART}/moon${i}.webp`} alt="" style={{ transformOrigin: pct(p) }} />
            ))}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-k="eye" className={s.fill} src={`${ART}/eye.webp`} alt="" style={{ transformOrigin: pct(C.eye) }} />
          </div>
          <div data-p="moon" className={s.moon}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${ART}/scene0.webp`} alt="" />
          </div>
        </div>

        <div data-p="diya" className={s.diya}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-p="diya-body" className={s.diyaBody} src={`${ART}/diya-body.png`} alt="" />
          <div data-p="flame" className={`${s.layer} ${s.flame}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-p="flame-img" src={`${ART}/diya-flame.png`} alt="" />
          </div>
        </div>

        <div className={s.names} aria-hidden="true">
          {SCRIPTS.map(([t, f]) => (
            <span key={f} data-p="name" style={{ fontFamily: `'${f}', serif` }}>{t}</span>
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img data-p="word" className={s.word} src={`${ART}/scene3.webp`} alt="" />
      </div>
    </motion.div>
  );
}

