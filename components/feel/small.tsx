"use client";

// The two small overlays: the daily "Day N with Divasya" banner at the top,
// and a gentle fall of petals over the screen (a journey day done). Neither
// blocks a touch; the banner hides on its own or on a tap.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";
import type { MomentParticle } from "@/lib/feel";
import { play, reduced } from "@/lib/motion";
import { particleField } from "./particles";
import s from "./moment.module.css";

const BANNER_MS = 3000;

export function DayBanner({ text, onDone }: { text: string; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const leaving = useRef(false);

  const leave = () => {
    const el = ref.current;
    if (leaving.current) return;
    leaving.current = true;
    if (!el) { doneRef.current(); return; }
    const RM = reduced();
    play(el, RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "translate(-50%, 0)" }, { opacity: 0, transform: "translate(-50%, -24px)" }],
      { dur: RM ? 150 : 360, ease: "in", then: true }).finished.then(() => doneRef.current(), () => doneRef.current());
  };

  useEffect(() => {
    const el = ref.current;
    const RM = reduced();
    if (el) play(el, RM ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translate(-50%, -28px)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
      RM ? { dur: 150 } : { spring: [0.5, 0.74] });
    const lotus = el?.querySelector("img");
    if (lotus && !RM) play(lotus, [{ transform: "scale(.4) rotate(-20deg)" }, { transform: "none" }], { at: 140, spring: [0.5, 0.6] });
    const t = window.setTimeout(leave, BANNER_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={ref} className={s.banner} role="status" onClick={leave} data-no-feel data-i18n-new>
      <img src="/mandir/flowers/lotus.webp" alt="" />
      <span>{text}</span>
    </div>
  );
}

export function PetalFall({ particles, onDone }: { particles: MomentParticle[]; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    // with reduced motion nothing falls: the toast and haptic carry the moment
    if (reduced() || !ref.current) { doneRef.current(); return; }
    const stop = particleField(ref.current, particles, { gentle: true, spawnFor: 1600 });
    const t = window.setTimeout(() => doneRef.current(), 6500);
    return () => { stop(); window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className={s.fall} aria-hidden />;
}
