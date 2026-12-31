"use client";

// You won N Punya: a centred card springs up over a scrim, a burst of petals
// and turning coins, the amount counts up with light ticks. Closes on its own,
// on Done, or on a tap outside the card.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";
import { play, reduced } from "@/lib/motion";
import { countUp, petalBurst } from "./burst";
import s from "./feel.module.css";

const AUTO_CLOSE_MS = 3600;
const fmt = (n: number) => n.toLocaleString("en-IN");

export function PunyaWon({ amount, title, onDone }: { amount: number; title?: string; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const amtRef = useRef<HTMLSpanElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const closing = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const root = rootRef.current;
    if (!root) { doneRef.current(); return; }
    play(root, [{ opacity: 1 }, { opacity: 0 }], { dur: reduced() ? 120 : 220, ease: "out", then: true })
      .finished.then(() => doneRef.current(), () => doneRef.current());
  };

  useEffect(() => {
    const RM = reduced();
    const root = rootRef.current, card = cardRef.current, amt = amtRef.current, fx = fxRef.current;
    const stops: (() => void)[] = [];
    const timers: number[] = [];
    if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: RM ? 120 : 200, ease: "out" });
    if (RM) {
      if (amt) amt.textContent = fmt(amount);
    } else {
      if (card) play(card, [{ transform: "translateY(24px) scale(.9)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1 }], { at: 40, spring: [0.5, 0.66] });
      timers.push(window.setTimeout(() => {
        if (amt) stops.push(countUp(amt, amount, { ticks: 6 }));
        if (fx && amt) {
          const ra = amt.getBoundingClientRect(), rf = fx.getBoundingClientRect();
          stops.push(petalBurst(fx, ra.left + ra.width / 2 - rf.left, ra.top + ra.height / 2 - rf.top, { count: 32, speed: 190, coins: true }));
        }
      }, 200));
    }
    timers.push(window.setTimeout(close, AUTO_CLOSE_MS));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stops.forEach((f) => f());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={rootRef} className={s.won} role="alertdialog" aria-modal="true" aria-label={`You won ${fmt(amount)} Punya`} onClick={close} data-no-feel>
      <div ref={cardRef} className={s.wonCard} onClick={(e) => e.stopPropagation()}>
        <img className={s.wonArt} src="/spot/punya.webp" alt="" />
        {title && <div className={s.wonTitle}>{title}</div>}
        <div className={s.wonAmt} translate="no">+<span ref={amtRef}>{fmt(amount)}</span></div>
        <div className={s.wonLine}>{`You won ${fmt(amount)} Punya`}</div>
        <button type="button" className={s.wonGo} onClick={close}>Done</button>
      </div>
      {/* above the card, so the saffron petals and coins cross it */}
      <canvas ref={fxRef} className={s.fx} style={{ zIndex: 2 }} aria-hidden />
    </div>
  );
}
