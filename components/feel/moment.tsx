"use client";

// A full-screen moment (lib/feel showMoment and the show* calls built on it),
// ported from design-preview/moments.html. Pure black; one real object that
// does something physical (components/feel/objects.tsx); then the number, and
// one short line saying why or who; one white "Done" capsule.
//
// The delta (green "+25" when something is added, red "−25" when something is
// taken away) rises in, counts up with light selection ticks, and pops once
// with a success (green) or warning (red) haptic. Every beat of the object has
// its own haptic and, for the coin, its own sound.
//
// Tap anywhere (or Done) closes it. With reduced motion it opens on its final
// frame, still and complete, and plays only the last beat.
/* eslint-disable @next/next/no-img-element */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { deltaText, feel, playSound, type MomentSpec } from "@/lib/feel";
import { fmtCount } from "@/lib/feel-moments";
import { haptic } from "@/lib/haptics";
import { play, reduced, spring } from "@/lib/motion";
import { shareToWhatsApp, shareViaSystem, withSignature } from "@/lib/share";
import { AWAY, diyaAt, ObjectView, runObject, SPRING, TOSS_SETTLED } from "./objects";
import s from "./moment.module.css";

type Beat = "count" | "delta" | "kicker" | "title" | "line" | "btn";

/** When each part arrives, and when the final event plays, for this moment. */
function plan(spec: MomentSpec): { at: Record<Beat, number>; event: number | null; eventHaptic: boolean; countDur: number } {
  const o = spec.object;
  const bigDelta = !!spec.delta && !spec.delta.small;
  switch (o.kind) {
    case "tick":
      return { at: { count: 1000, delta: 1000, kicker: 1250, title: 1250, line: 1400, btn: 1700 }, event: 1000, eventHaptic: !bigDelta, countDur: 700 };
    case "coin": {
      const R = o.motion === "toss" ? TOSS_SETTLED + 80 : AWAY.flickAt + AWAY.flight;
      const after = o.motion === "toss" ? 120 : 150;
      // the coin's own sounds and the pop's haptic are the whole of it: no extra event
      return { at: { count: R, delta: R, kicker: R + after, title: R + after, line: R + after + 150, btn: R + (o.motion === "toss" ? 820 : 800) }, event: null, eventHaptic: false, countDur: 650 };
    }
    case "diyas": {
      const R = diyaAt(o.lit - 1) + 280;
      return { at: { count: R, delta: R, kicker: R + 200, title: R + 200, line: R + 300, btn: R + 550 }, event: R, eventHaptic: true, countDur: 0 };
    }
    case "mala":
      return { at: { count: 500, delta: 1850, kicker: 1700, title: 1700, line: 1850, btn: 2150 }, event: 1650, eventHaptic: true, countDur: 1100 };
    case "leaf":
      return { at: { count: 800, delta: 800, kicker: 800, title: 800, line: 950, btn: 1250 }, event: 520, eventHaptic: true, countDur: 0 };
    case "art":
      return bigDelta
        ? { at: { count: 700, delta: 700, kicker: 1380, title: 1420, line: 1560, btn: 1900 }, event: 700, eventHaptic: false, countDur: 0 }
        : { at: { count: 760, delta: 760, kicker: 760, title: 800, line: 950, btn: 1250 }, event: 900, eventHaptic: true, countDur: 0 };
  }
}

/** Selection ticks during a count, no closer than this (ms), so a big number does not buzz continuously. */
const TICK_GAP = 45;

export function Moment({ spec, onDone }: { spec: MomentSpec; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const objRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const deltaRef = useRef<HTMLDivElement>(null);
  const deltaNumRef = useRef<HTMLSpanElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const RM = useRef(reduced()).current;

  const { count, delta } = spec;
  const art = spec.object.kind === "art";
  const autoClose = spec.autoClose ?? (spec.share || spec.verse ? 0 : 6000);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const root = rootRef.current;
    const finish = () => { doneRef.current(); spec.onDone?.(); };
    if (!root) { finish(); return; }
    play(root, [{ opacity: 1 }, { opacity: 0 }], { dur: RM ? 120 : 280, ease: "out", then: true })
      .finished.then(finish, finish);
  };

  useLayoutEffect(() => {
    const root = rootRef.current;
    const timers: number[] = [];
    const stops: (() => void)[] = [];
    const at = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
    const audible = spec.sound !== false;
    const snd = (n: Parameters<typeof playSound>[0]) => { if (audible) playSound(n); };
    let lastTick = 0;
    const tick = () => { const t = performance.now(); if (t - lastTick < TICK_GAP) return; lastTick = t; haptic("selection"); };
    const event = spec.event ?? "success";
    goRef.current?.focus({ preventScroll: true });

    if (RM) {
      if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: 140, ease: "out" });
      root?.querySelectorAll<HTMLElement>("[data-at]").forEach((el) => { el.style.opacity = "1"; });
      feel(event, { sound: audible });
    } else {
      const p = plan(spec);
      if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: 180, ease: "out" });
      const reveal = (beat: Beat) => {
        root?.querySelectorAll<HTMLElement>(`[data-at="${beat}"]`).forEach((el) => {
          play(el, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { spring: SPRING });
        });
      };
      if (objRef.current) {
        stops.push(runObject(objRef.current, spec.object, {
          snd, at,
          diyaCatch: () => feel("diyaLit", { haptic: false, sound: audible }),
        }));
      }

      // the white number: rolls up (an amount paid, the last beads), or simply arrives
      if (count) at(p.at.count, () => {
        reveal("count");
        const el = numRef.current;
        if (!el || !count.roll || !p.countDur) return;
        const from = count.from ?? 0, to = count.to, t0 = performance.now();
        let last = from, raf = 0;
        const f = (t: number) => {
          const u = Math.min(1, (t - t0) / p.countDur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - u, 3)));
          if (v !== last) { last = v; tick(); }
          el.textContent = fmtCount(v);
          if (u < 1) raf = requestAnimationFrame(f);
        };
        raf = requestAnimationFrame(f);
        stops.push(() => cancelAnimationFrame(raf));
      });

      // the delta: rises in, counts with light ticks, pops once
      if (delta) at(p.at.delta, () => {
        const d = deltaRef.current, el = deltaNumRef.current;
        if (!d || !el) return;
        if (delta.small) { reveal("delta"); return; }
        play(d, [{ opacity: 0, transform: "translateY(46px) scale(.55)" }, { opacity: 1, transform: "none" }], { spring: SPRING });
        const to = delta.amount, t0 = performance.now(), ms = 650;
        let last = 0, raf = 0;
        const f = (t: number) => {
          const u = Math.min(1, (t - t0) / ms), v = Math.max(1, Math.round(to * (1 - Math.pow(1 - u, 3))));
          if (v !== last) { last = v; tick(); }
          el.textContent = deltaText(delta, v);
          if (u < 1) { raf = requestAnimationFrame(f); return; }
          play(el, [{ transform: "none" }, { transform: "scale(1.08)" }, { transform: "none" }], { dur: 320, ease: "ease" });
          haptic(delta.dir === "up" ? "success" : "warning");
        };
        raf = requestAnimationFrame(f);
        stops.push(() => cancelAnimationFrame(raf));
      });

      if (p.event !== null) at(p.event, () => feel(event, { sound: audible, haptic: p.eventHaptic }));
      (["kicker", "title", "line", "btn"] as const).forEach((b) => at(p.at[b], () => reveal(b)));
    }

    if (autoClose > 0) at(autoClose, close);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stops.forEach((f) => f());
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const share = spec.share;
  const rootStyle = { "--spring": spring(...SPRING).easing } as CSSProperties;
  return (
    <div
      ref={rootRef}
      className={s.moment}
      style={rootStyle}
      role="alertdialog" aria-modal="true" aria-label={spec.title ?? spec.kicker ?? "Done"}
      onClick={close}
      data-no-feel
      data-i18n-new
    >
      <div className={s.stage}>
        <div ref={objRef} className={`${s.obj} ${art ? s.artObj : ""}`} aria-hidden>
          <ObjectView o={spec.object} still={RM} />
        </div>

        {count && (
          <>
            <div className={`${s.num} ${s.in}`} data-at="count" translate="no">
              {count.prefix ?? ""}<span ref={numRef}>{fmtCount(RM || !count.roll ? count.to : count.from ?? 0)}</span>
            </div>
            {count.unit && <div className={`${s.unit} ${s.in}`} data-at="count">{count.unit}</div>}
          </>
        )}
        {delta && (
          <div ref={deltaRef} className={`${s.delta} ${s[delta.dir]} ${delta.small ? s.small : ""}`} data-at="delta" translate="no">
            <span ref={deltaNumRef}>{deltaText(delta, RM || delta.small ? delta.amount : 0)}</span>
          </div>
        )}
        {spec.kicker && <div className={`${s.kicker} ${s.in}`} data-at="kicker">{spec.kicker}</div>}
        {spec.title && <h2 className={`${s.title} ${s.in}`} data-at="title">{spec.title}</h2>}
        {spec.line && <p className={`${s.line} ${s.in}`} data-at="line">{spec.line}</p>}
        {spec.verse && (
          <figure className={`${s.verse} ${s.in}`} data-at="line">
            <blockquote>{spec.verse.text}</blockquote>
            <figcaption>{spec.verse.ref}</figcaption>
          </figure>
        )}
      </div>

      <div className={`${s.actions} ${s.in}`} data-at="btn" onClick={(e) => e.stopPropagation()}>
        {share && (
          <div className={s.shareRow}>
            <button type="button" className={s.share} onClick={() => { haptic("light"); shareToWhatsApp(share.text); }}>
              <img src="/brand/whatsapp.svg" alt="" width={20} height={20} />
              WhatsApp
            </button>
            <button type="button" className={s.share} onClick={() => { haptic("light"); void shareViaSystem(withSignature(share.text), share.title); }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
              </svg>
              Share
            </button>
          </div>
        )}
        <button ref={goRef} type="button" className={s.btn} onClick={close}>{spec.button ?? "Done"}</button>
      </div>
    </div>
  );
}
