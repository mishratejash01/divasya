"use client";

// The compact moments: a small black capsule that drops in at the top of the
// screen and lifts away. PunyaToast says what changed and why, in the language
// of the full-screen moments (a green "+11" and the reason, no word "Punya");
// DayBanner carries a short line of its own ("Day 5 with Divasya").
// Neither blocks a touch; a tap on one sends it away.
import { useEffect, useRef, type ReactNode } from "react";
import { deltaText } from "@/lib/feel";
import { play, reduced } from "@/lib/motion";
import s from "./feel.module.css";

const HOLD_MS = 1800;
const BANNER_MS = 3000;

function Capsule({ hold, onDone, children }: { hold: number; onDone: () => void; children: ReactNode }) {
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
    play(el, RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-20px) scale(.96)" }],
      { dur: RM ? 150 : 320, ease: "in", then: true }).finished.then(() => doneRef.current(), () => doneRef.current());
  };

  useEffect(() => {
    const el = ref.current;
    const RM = reduced();
    if (el) play(el, RM ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(-24px) scale(.94)" }, { opacity: 1, transform: "none" }],
      RM ? { dur: 150 } : { spring: [0.48, 0.73] });
    const t = window.setTimeout(leave, hold);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={ref} className={s.capsule} role="status" onClick={leave} data-no-feel data-i18n-new>
      {children}
    </div>
  );
}

export function PunyaToast({ amount, dir, reason, onDone }: { amount: number; dir: "up" | "down"; reason?: string; onDone: () => void }) {
  return (
    <Capsule hold={HOLD_MS} onDone={onDone}>
      <b className={dir === "up" ? s.up : s.down} translate="no">{deltaText({ amount, dir })}</b>
      {reason && <span>{reason}</span>}
    </Capsule>
  );
}

export function DayBanner({ text, onDone }: { text: string; onDone: () => void }) {
  return (
    <Capsule hold={BANNER_MS} onDone={onDone}>
      <span>{text}</span>
    </Capsule>
  );
}
