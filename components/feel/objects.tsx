"use client";

// The one real object at the centre of a moment (design-preview/moments.html):
//
//    tick   a green circle draws itself, fills, and a black tick strokes in
//    coin   a brass coin flicked from below: it arcs up flipping end over end six
//           times, lands with a thud, wobbles three small ticks and catches the
//           light. Or, for Punya spent, it is flicked up and away off the screen.
//    diyas  one diya per day, lit one after another, the last one bigger
//    mala   the chosen mala turns into place
//    leaf   a flat calendar leaf drops in
//    art    deity art, large, settling in
//
// ObjectView draws it; runObject plays it and its haptics and sounds, and
// returns a cancel. With reduced motion the object is drawn on its final frame.
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import type { MomentObject } from "@/lib/feel";
import type { FeelSound } from "@/lib/feel-core";
import { fmtCount } from "@/lib/feel-moments";
import { haptic } from "@/lib/haptics";
import { play } from "@/lib/motion";
import s from "./moment.module.css";

/** The springs of the preview: stiffness 170 / damping 19, and 90 / 13. */
export const SPRING: [number, number] = [0.48, 0.73];
export const SPRING_SLOW: [number, number] = [0.66, 0.68];

const DISCS = Array.from({ length: 14 }, (_, i) => i);

/** The size of the number on the coin, by how many characters it has. */
function faceSize(text: string): string {
  const n = text.length;
  return `${n <= 2 ? 86 : n === 3 ? 70 : n === 4 ? 58 : n === 5 ? 50 : 42}px`;
}

export function ObjectView({ o, still }: { o: MomentObject; still: boolean }) {
  switch (o.kind) {
    case "tick":
      return (
        <div className={`${s.tick} ${still ? s.still : ""}`} data-obj>
          <svg viewBox="0 0 150 150" aria-hidden>
            <circle className={s.fill} cx="75" cy="75" r="70" />
            <circle className={s.ring} cx="75" cy="75" r="70" />
            <path className={s.mark} d="M47 77 L67 97 L105 57" />
          </svg>
        </div>
      );
    case "coin": {
      const face = fmtCount(o.face);
      return (
        <div className={s.coin} data-obj style={{ "--face": faceSize(face), ...(still ? { opacity: 1 } : null) } as CSSProperties}>
          {DISCS.map((i) => <i key={i} style={{ transform: `translateZ(${-i}px)` }} />)}
          <div className={`${s.face} ${s.back}`}><b translate="no">{face}</b></div>
          <div className={s.face} style={{ transform: "translateZ(1px)" }}><b translate="no">{face}</b></div>
        </div>
      );
    }
    case "diyas":
      return (
        <div className={s.diyas} data-obj>
          {Array.from({ length: o.lit }, (_, i) => (
            <div key={i} className={`${s.diya} ${i === o.lit - 1 ? s.big : ""} ${still ? s.lit : ""}`} data-diya>
              <img className={s.b} src="/opening/diya-body.png" alt="" draggable={false} />
              <img className={s.f} src="/opening/diya-flame.png" alt="" draggable={false} />
            </div>
          ))}
        </div>
      );
    case "mala":
      return <img className={s.mala} data-obj src={o.src} alt="" draggable={false} style={still ? { opacity: 1 } : undefined} />;
    case "leaf":
      return (
        <div className={s.leaf} data-obj style={still ? { opacity: 1 } : undefined}>
          <div className={s.mo}>{o.month}</div>
          <div className={s.d} translate="no">{o.day}</div>
          <div className={s.w}>{o.weekday}</div>
        </div>
      );
    case "art":
      return <img className={s.art} data-obj src={o.src} alt="" draggable={false} style={still ? { opacity: 1 } : undefined} />;
  }
}

type Ctx = {
  /** a sound, if the moment may make one */
  snd: (name: FeelSound) => void;
  /** the diya's catch (whoosh), if the moment may make a sound */
  diyaCatch: () => void;
  /** a beat to wait for: setTimeout tracked for cancel */
  at: (ms: number, f: () => void) => void;
};

/** When the toss settles: the words start after this. */
export const TOSS = { flickAt: 250, flight: 1050, wobble: 900 };
export const TOSS_SETTLED = TOSS.flickAt + TOSS.flight + TOSS.wobble;
export const AWAY = { flickAt: 600, flight: 700 };

/** Play the object. Returns a cancel for anything still running. */
export function runObject(box: HTMLElement, o: MomentObject, x: Ctx): () => void {
  const el = box.querySelector<HTMLElement>("[data-obj]");
  if (!el) return () => {};
  let raf = 0;
  const stop = () => cancelAnimationFrame(raf);

  switch (o.kind) {
    case "tick":
      el.classList.add(s.go);
      // the ring closes
      x.at(520, () => haptic("light"));
      break;

    case "coin": {
      if (o.motion === "toss") {
        const { flickAt, flight: T, wobble: W } = TOSS;
        const set = (y: number, rx: number, ry: number, sc: number) => {
          el.style.transform = `translateY(${y}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`;
        };
        set(300, 75, 0, 0.75);
        const t0 = performance.now() + flickAt;
        let flicked = false, landed = false, ticks = 0, lastSign = 1;
        const f = (now: number) => {
          const t = now - t0;
          if (t < 0) { raf = requestAnimationFrame(f); return; }
          if (!flicked) { flicked = true; el.style.opacity = "1"; haptic("light"); x.snd("coinFlick"); }
          if (t < T) {
            // a thumb flick: up in an arc, six turns end over end, easing out
            const u = t / T, y = 300 * (1 - u) - 4 * 330 * u * (1 - u), spin = 1 - Math.pow(1 - u, 1.6);
            set(y, 75 * (1 - u) + 360 * 6 * spin, 16 * Math.sin(u * Math.PI), 0.75 + 0.4 * Math.sin(u * Math.PI) * (1 - u) + 0.25 * u);
            raf = requestAnimationFrame(f);
            return;
          }
          if (!landed) { landed = true; haptic("heavy"); x.snd("coinLand"); }
          const sec = (t - T) / 1000;
          if (sec < W / 1000) {
            // a damped wobble on the table, three small ticks as it rocks
            const e = Math.exp(-5.5 * sec), rx = 26 * e * Math.cos(22 * sec), y = -18 * Math.exp(-7 * sec) * Math.abs(Math.sin(11 * sec));
            const sg = Math.sign(rx);
            if (sg !== lastSign && ticks < 3) { ticks++; haptic("selection"); }
            lastSign = sg;
            set(y, rx, 0, 1);
            raf = requestAnimationFrame(f);
            return;
          }
          set(0, 0, 0, 1);
          el.classList.add(s.shine);
        };
        raf = requestAnimationFrame(f);
      } else {
        // flicked up and away, off the screen
        const set = (y: number, rx: number, sc: number, op: number) => {
          el.style.transform = `translateY(${y}px) rotateX(${rx}deg) scale(${sc})`;
          el.style.opacity = String(op);
        };
        set(0, 0, 1, 1);
        const t0 = performance.now() + AWAY.flickAt;
        let fired = false;
        const f = (now: number) => {
          const t = now - t0;
          if (t < 0) { raf = requestAnimationFrame(f); return; }
          if (!fired) { fired = true; haptic("light"); x.snd("coinFlick"); }
          const u = Math.min(1, t / AWAY.flight), e = u * u;
          set(-40 * Math.sin(u * Math.PI * 0.5) - 620 * e, 360 * 4 * e, 1 - 0.35 * e, 1 - Math.max(0, (u - 0.7) / 0.3));
          if (u < 1) raf = requestAnimationFrame(f);
        };
        raf = requestAnimationFrame(f);
      }
      break;
    }

    case "diyas": {
      const all = el.querySelectorAll<HTMLElement>("[data-diya]");
      all.forEach((d, i) => x.at(diyaAt(i), () => {
        d.classList.add(s.lit);
        const last = i === all.length - 1;
        haptic(last ? "heavy" : "light");
        if (last) x.diyaCatch();
      }));
      break;
    }

    case "mala":
      play(el, [{ opacity: 0, transform: "rotate(-40deg) scale(.85)" }, { opacity: 1, transform: "none" }], { at: 60, spring: SPRING_SLOW });
      break;

    case "leaf":
      play(el, [{ opacity: 0, transform: "translateY(-60px)" }, { opacity: 1, transform: "none" }], { at: 60, spring: SPRING });
      break;

    case "art":
      play(el, [{ opacity: 0, transform: "translateY(24px) scale(.92)" }, { opacity: 1, transform: "none" }], { at: 60, spring: [0.6, 0.8] });
      x.at(520, () => haptic("light"));
      break;
  }
  return stop;
}

/** When the i-th diya catches. */
export const diyaAt = (i: number) => 250 + i * 170;
