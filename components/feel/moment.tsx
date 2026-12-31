"use client";

// A full-screen moment (lib/feel showMoment and the show* calls built on it).
// Staged like a small ritual over about 1.6 s, on the iOS springs of lib/motion:
//
//    0 ms     the ground fades up (a deep tone with a paper grain)
//    160 ms   the art springs in, turning a little, and settles; a light tap as it lands
//    200 ms   a thin kolam line draws itself round the art
//    420 ms   petals, flowers, coins or stars cross the whole screen
//    640 ms   the number counts up, with light ticks, then a light sweep across it once
//    820 ms   the headline, then the line under it
//    1180 ms  the button
//    end      the moment's own haptic and sound (success and a chime, a bell...)
//
// Tap anywhere (or Continue) closes it. With reduced motion it opens on its
// final frame, still and complete, and plays only the last beat.
/* eslint-disable @next/next/no-img-element */
import { useLayoutEffect, useRef } from "react";
import { feel, type MomentSpec } from "@/lib/feel";
import { haptic } from "@/lib/haptics";
import { hapticAt, play, reduced } from "@/lib/motion";
import { fmtCount } from "@/lib/feel-moments";
import { shareToWhatsApp, shareViaSystem, withSignature } from "@/lib/share";
import { countUp } from "./burst";
import { particleField } from "./particles";
import { Hero, Kolam } from "./heroes";
import s from "./moment.module.css";

const T = { art: 160, fx: 420, num: 640, head: 820, line: 920, btn: 1180, end: 1420 };

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function Moment({ spec, onDone }: { spec: MomentSpec; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const layout = spec.layout ?? "center";
  const fmt = spec.count?.format === "inr" ? inr : fmtCount;
  const numText = spec.count ? `${spec.count.prefix ?? ""}${fmt(spec.count.to)}` : "";
  const autoClose = spec.autoClose ?? (spec.share ? 0 : 5200);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const root = rootRef.current;
    const finish = () => { doneRef.current(); spec.onDone?.(); };
    if (!root) { finish(); return; }
    play(root, [{ opacity: 1 }, { opacity: 0 }], { dur: reduced() ? 120 : 280, ease: "out", then: true })
      .finished.then(finish, finish);
  };

  useLayoutEffect(() => {
    const RM = reduced();
    const root = rootRef.current, fx = fxRef.current, num = numRef.current;
    const stops: (() => void)[] = [];
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    const end = () => feel(spec.event ?? "success", { sound: spec.sound !== false });
    goRef.current?.focus({ preventScroll: true });

    if (RM) {
      if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: 140, ease: "out" });
      // the still, final frame: stars only (nothing moving across the screen)
      if (fx && spec.particles?.includes("stars")) stops.push(particleField(fx, ["stars"]));
      end();
    } else {
      if (root) play(root, [{ opacity: 0 }, { opacity: 1 }], { dur: 240, ease: "out" });
      // the words and the button arrive after the art
      root?.querySelectorAll<HTMLElement>("[data-in]").forEach((el) => {
        const d = Number(el.dataset.in);
        play(el, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { at: d, spring: [0.5, 0.86] });
      });
      // the art lands: a light tap (the hero sets its own entrance)
      stops.push(hapticAt("light", T.art + 400));
      at(T.fx, () => {
        if (!fx || !spec.particles?.length) return;
        const h = heroRef.current?.getBoundingClientRect(), r = fx.getBoundingClientRect();
        const origin = h ? { x: h.left + h.width / 2 - r.left, y: h.top + h.height / 2 - r.top } : undefined;
        stops.push(particleField(fx, spec.particles, { origin }));
      });
      if (spec.count && num) {
        at(T.num, () => {
          const to = spec.count!.to;
          stops.push(countUp(num, to, {
            dur: Math.min(900, 520 + Math.log10(to + 1) * 120),
            ticks: Math.min(6, Math.max(2, Math.round(Math.log2(to + 1)))),
            format: (n) => `${spec.count!.prefix ?? ""}${fmt(n)}`,
            onEnd: () => {
              num.parentElement?.classList.add(s.shine);
              window.setTimeout(end, 60);
            },
          }));
        });
      } else {
        at(T.end, end);
      }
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
  return (
    <div
      ref={rootRef}
      className={`${s.moment} ${s[spec.theme]} ${layout === "editorial" ? s.editorial : s.center}`}
      role="alertdialog" aria-modal="true" aria-label={spec.headline}
      onClick={close}
      data-no-feel
      data-i18n-new
    >
      <div className={s.grain} aria-hidden />
      <div ref={heroRef} className={s.heroBox} aria-hidden>
        <Kolam />
        <Hero hero={spec.hero} />
      </div>

      <div className={s.words}>
        {spec.kicker && <div className={s.kicker} data-in={T.head - 80}>{spec.kicker}</div>}
        {spec.count && (
          <div className={s.numRow} data-in={T.num - 120}>
            <span className={s.num} data-v={numText} translate="no">
              <span ref={numRef}>{reduced() ? numText : `${spec.count.prefix ?? ""}${fmt(0)}`}</span>
            </span>
            {spec.count.unit && <span className={s.unit}>{spec.count.unit}</span>}
          </div>
        )}
        <h2 className={s.head} data-in={T.head}>{spec.headline}</h2>
        {spec.line && <p className={s.line} data-in={T.line}>{spec.line}</p>}
        {spec.verse && (
          <figure className={s.verse} data-in={T.line}>
            <blockquote>{spec.verse.text}</blockquote>
            <figcaption>{spec.verse.ref}</figcaption>
          </figure>
        )}
      </div>

      <div className={s.actions} data-in={T.btn} onClick={(e) => e.stopPropagation()}>
        {share && (
          <div className={s.shareRow}>
            <button type="button" className={s.wa} onClick={() => { haptic("light"); shareToWhatsApp(share.text); }}>
              <img src="/brand/whatsapp.svg" alt="" width={22} height={22} />
              WhatsApp
            </button>
            <button type="button" className={s.sys} onClick={() => { haptic("light"); void shareViaSystem(withSignature(share.text), share.title); }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
              </svg>
              Share
            </button>
          </div>
        )}
        <button ref={goRef} type="button" className={s.go} onClick={close}>{spec.button ?? "Continue"}</button>
      </div>

      {/* above everything but the buttons, so petals cross the art and the words */}
      <canvas ref={fxRef} className={s.fx} aria-hidden />
    </div>
  );
}
