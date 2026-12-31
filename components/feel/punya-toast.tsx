"use client";

// +N Punya: a small pill that rises from above the tab bar and fades away.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";
import { play, reduced } from "@/lib/motion";
import s from "./feel.module.css";

const HOLD_MS = 1500;

export function PunyaToast({ amount, onDone }: { amount: number; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const el = ref.current;
    if (!el) { doneRef.current(); return; }
    const RM = reduced();
    let out: Animation | null = null;
    play(el, RM ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(16px) scale(.92)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
      RM ? { dur: 150 } : { spring: [0.45, 0.7] });
    const t = window.setTimeout(() => {
      out = play(el, RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-28px)" }],
        { dur: RM ? 150 : 520, ease: "out", then: true });
      out.finished.then(() => doneRef.current(), () => doneRef.current());
    }, HOLD_MS);
    return () => { window.clearTimeout(t); out?.cancel(); };
  }, []);

  return (
    <div ref={ref} className={s.toast} role="status">
      <img src="/spot/punya.webp" alt="" />
      <span><b translate="no">+{amount.toLocaleString("en-IN")}</b> Punya</span>
    </div>
  );
}
