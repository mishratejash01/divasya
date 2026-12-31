"use client";

// Payment successful: the screen turns green, a white disc springs in and its
// tick draws itself, the amount counts up, a light burst of white and soft
// saffron petals, then it closes on its own (or on Continue).
import { useEffect, useRef } from "react";
import { play, reduced } from "@/lib/motion";
import { countUp, petalBurst } from "./burst";
import s from "./feel.module.css";

const TICK = "M5 12.5l4.5 4.5L19 7.5";
const AUTO_CLOSE_MS = 4200;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function PaymentSuccess({ amount, title, onDone }: { amount: number; title?: string; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const tickRef = useRef<SVGPathElement>(null);
  const amtRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const root = rootRef.current;
    if (!root) { doneRef.current(); return; }
    play(root, [{ opacity: 1 }, { opacity: 0 }], { dur: reduced() ? 120 : 260, ease: "out", then: true })
      .finished.then(() => doneRef.current(), () => doneRef.current());
  };

  useEffect(() => {
    const RM = reduced();
    const root = rootRef.current, ring = ringRef.current, tick = tickRef.current, amt = amtRef.current, fx = fxRef.current;
    const stops: (() => void)[] = [];
    const timers: number[] = [];
    goRef.current?.focus({ preventScroll: true });
    if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: RM ? 120 : 220, ease: "out" });
    if (RM) {
      if (amt) amt.textContent = inr(amount);
    } else {
      if (ring) play(ring, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { at: 80, spring: [0.5, 0.58] });
      if (tick) play(tick, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { at: 220, spring: [0.6, 0.9] });
      timers.push(window.setTimeout(() => {
        if (amt) stops.push(countUp(amt, amount, { format: inr, dur: Math.min(900, 480 + Math.log10(amount + 1) * 160) }));
        if (fx && ring) {
          const rr = ring.getBoundingClientRect(), rf = fx.getBoundingClientRect();
          stops.push(petalBurst(fx, rr.left + rr.width / 2 - rf.left, rr.top + rr.height / 2 - rf.top, { count: 34, speed: 200 }));
        }
      }, 260));
    }
    timers.push(window.setTimeout(close, AUTO_CLOSE_MS));
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stops.forEach((f) => f());
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={rootRef} className={s.pay} role="alertdialog" aria-modal="true" aria-label="Payment successful" data-no-feel>
      <canvas ref={fxRef} className={s.fx} aria-hidden />
      <div className={s.payBody}>
        <div ref={ringRef} className={s.ring}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path ref={tickRef} d={TICK} pathLength={1} strokeDasharray={1} strokeDashoffset={reduced() ? 0 : 1} />
          </svg>
        </div>
        <h2 className={s.payHead}>Payment successful</h2>
        <div ref={amtRef} className={s.payAmt} translate="no" aria-label={inr(amount)}>{inr(amount)}</div>
        {title && <div className={s.payFor}>{title}</div>}
      </div>
      <button ref={goRef} type="button" className={s.payGo} onClick={close}>Continue</button>
    </div>
  );
}
