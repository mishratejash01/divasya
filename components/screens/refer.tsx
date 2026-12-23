"use client";
/* eslint-disable @next/next/no-img-element */

// ============================================================================
//  Refer and earn (design-preview/incoming/refer-punya-v2.html).
//  The painted ghat that closes Home as a layered hero (the moon rises at
//  night), the person's Punya on a lotus that colours in from the stem, a
//  silver scratch card, their own invite link with Copy, WhatsApp and the
//  share sheet, how it works, rewards and the friends who joined.
//
//  The invite link carries the user id. Who joined, the per-friend reward,
//  the Punya balance, the daily gift and the rewards come from useReferral
//  (lib/referral.ts, backed by /api/referral/*). Until it answers, the lotus
//  shows the Punya earned in the app (useApp) and the rest stays locked.
//  Nothing here is made up.
// ============================================================================

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { CaretLeft, Check, Copy, LockSimple, ShareNetwork } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { play, press, reduced, springValue, type PlayOptions } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { useReferral, type CircleFriend, type Gift, type Reward } from "@/lib/referral";
import s from "./refer.module.css";

/** The Punya at which the lotus is fully open. */
const LOTUS_GOAL = 2000;
const INVITE_TEXT = "Join me on Divasya: Panchang, Kundli and daily darshan in one place.";

const fmt = (n: number) => n.toLocaleString("en-IN");

// the night sky's stars: x, y, scale
const STARS: [number, number, number][] = [
  [24, 52, 1], [70, 110, .8], [128, 40, 1.2], [176, 84, .8], [228, 30, 1], [262, 96, .8],
  [318, 56, 1.2], [372, 112, .8], [402, 44, 1], [48, 170, .8], [360, 168, 1],
];

const CHECK_PATH = "M5 12.5l4.5 4.5L19 7.5";

async function writeText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older WebViews: the hidden-textarea copy
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

/** "today", "yesterday", "5 days ago" */
function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (!Number.isFinite(days) || days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export function ReferScreen() {
  const { back, user, profile, punya: appPunya } = useApp();
  const ref = useReferral(user?.id ?? profile?.id ?? null);
  // once the referral server answers, its ledger is the balance that can be redeemed
  const punya = ref.live && ref.balance != null ? ref.balance : appPunya;
  const [night] = useState(() => { const h = new Date().getHours(); return h < 6 || h >= 18; });

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const balRef = useRef<HTMLSpanElement>(null);
  const bloomRef = useRef<HTMLImageElement>(null);
  const idleRef = useRef<HTMLSpanElement>(null);
  const doneRef = useRef<HTMLSpanElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const say = (msg: string) => setToast({ msg, key: Date.now() });

  // ── entry: the dawn opens, the layers rise in turn, the orb lifts, the
  //    sections cascade. Before paint, so nothing flashes in its end state.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const RM = reduced();
    const anims: Animation[] = [];
    const P = (el: Element | null | undefined, f: Keyframe[], o: PlayOptions) => { if (el) anims.push(play(el, f, o)); };
    const q = (sel: string) => root.querySelector(sel);
    const secs = Array.from(root.querySelectorAll("[data-seq]"));
    if (RM) {
      P(q('[data-l="sky"] img'), [{ opacity: 0 }, { opacity: 1 }], { dur: 300 });
      P(q("[data-title]"), [{ opacity: 0 }, { opacity: 1 }], { dur: 300 });
      secs.forEach((el) => P(el, [{ opacity: 0 }, { opacity: 1 }], { dur: 250 }));
    } else {
      P(q('[data-l="sky"] img'), [{ opacity: 0 }, { opacity: 1 }], { dur: 420 });
      root.querySelectorAll("[data-star]").forEach((el, i) => P(el, [{ opacity: 0 }, { opacity: 1 }], { at: 260 + i * 45, dur: 700 }));
      P(q('[data-l="kailash"] img'), [{ transform: "translateY(36px)" }, { transform: "translateY(0)" }], { spring: [0.9, 1] });
      P(q('[data-l="hills"] img'), [{ transform: "translateY(46px)" }, { transform: "translateY(0)" }], { at: 90, spring: [0.85, 0.96] });
      P(q('[data-l="ghat"] img'), [{ transform: "translateY(64px)" }, { transform: "translateY(0)" }], { at: 180, spring: [0.8, 0.92] });
      P(q('[data-l="orb"] img'), [{ transform: "translateY(150px)" }, { transform: "translateY(0)" }], { at: 260, spring: [1.2, 1] });
      P(q("[data-title]"), [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "translateY(0)" }], { at: 320, spring: [0.6, 0.9] });
      const S0 = 300;
      secs.forEach((el, i) => P(el, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "translateY(0)" }], { at: S0 + i * 55, spring: [0.55, 0.88] }));
      P(q("[data-lotus]"), [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }], { at: S0 + 80, spring: [0.6, 0.7] });
    }
    return () => anims.forEach((a) => a.cancel());
  }, []);

  // ── parallax: as the page scrolls, far layers move up slower than near ones
  useEffect(() => {
    const sc = scrollRef.current, root = rootRef.current;
    if (!sc || !root || reduced()) return;
    const layers = Array.from(root.querySelectorAll<HTMLElement>("[data-k]")).map((el) => ({ el, k: Number(el.dataset.k) }));
    let raf = 0;
    const paint = () => {
      raf = 0;
      const y = Math.max(0, Math.min(sc.scrollTop, 420));
      layers.forEach(({ el, k }) => { el.style.transform = `translate3d(0, ${(y * k).toFixed(1)}px, 0)`; });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(paint); };
    sc.addEventListener("scroll", on, { passive: true });
    return () => { sc.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);

  // ── the balance counts with a no-bounce spring; the lotus colours in ──
  const countS = useRef(springValue(0, 1.0, 1));
  const fillS = useRef(springValue(0, 0.9, 0.9));
  const firstFill = useRef(true);
  useEffect(() => {
    const c = countS.current, f = fillS.current;
    const paintBal = (v: number) => { if (balRef.current) balRef.current.textContent = fmt(Math.round(v)); };
    const paintFill = (p: number) => {
      if (bloomRef.current) bloomRef.current.style.clipPath = `inset(${(100 - Math.max(0, Math.min(1, p)) * 100).toFixed(2)}% 0 0 0)`;
    };
    c.target = punya;
    f.target = Math.min(1, Math.max(0, punya / LOTUS_GOAL));
    if (reduced()) {
      c.value = c.target; f.value = f.target; paintBal(c.value); paintFill(f.value);
      return;
    }
    const delay = firstFill.current ? 420 : 0;
    firstFill.current = false;
    let raf = 0, last: number | null = null;
    const tick = (ts: number) => {
      const dt = last === null ? 0 : Math.min(0.05, (ts - last) / 1000);
      last = ts;
      paintBal(c.step(dt));
      paintFill(f.step(dt));
      const moving = Math.abs(c.value - c.target) > 0.5 || Math.abs(c.v) > 1
        || Math.abs(f.value - f.target) > 0.0005 || Math.abs(f.v) > 0.001;
      if (moving) raf = requestAnimationFrame(tick);
      else { c.value = c.target; c.v = 0; f.value = f.target; f.v = 0; paintBal(c.target); paintFill(f.target); }
    };
    const t = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, delay);
    return () => { window.clearTimeout(t); cancelAnimationFrame(raf); };
  }, [punya]);

  // ── the iOS press on every [data-press], including ones that mount later
  const pressed = useRef(new Map<Element, () => void>());
  useEffect(() => {
    if (reduced()) return;
    rootRef.current?.querySelectorAll<HTMLElement>("[data-press]").forEach((el) => {
      if (!pressed.current.has(el)) pressed.current.set(el, press(el));
    });
  });
  useEffect(() => {
    const map = pressed.current;
    return () => { map.forEach((off) => off()); map.clear(); };
  }, []);

  // ── toast ──
  useEffect(() => {
    const el = toastRef.current;
    if (!toast || !el) return;
    const RM = reduced();
    play(el, [{ opacity: 0, transform: "translateX(-50%) translateY(14px) scale(.96)" }, { opacity: 1, transform: "translateX(-50%) translateY(0) scale(1)" }],
      RM ? { dur: 150, then: true } : { spring: [0.45, 0.78], then: true });
    const id = window.setTimeout(() => {
      play(el, [{ opacity: 1, transform: "translateX(-50%) translateY(0)" }, { opacity: 0, transform: "translateX(-50%) translateY(8px)" }], { then: true, dur: 220, ease: "in" });
    }, 2000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // ── copy, WhatsApp, the share sheet ──
  const copyT = useRef(0);
  useEffect(() => () => window.clearTimeout(copyT.current), []);
  async function copy() {
    haptic("success");
    const ok = await writeText(ref.link);
    if (!ok) { say("Could not copy the link"); return; }
    const idle = idleRef.current, done = doneRef.current;
    if (!idle || !done) return;
    const RM = reduced();
    window.clearTimeout(copyT.current);
    play(idle, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.8)" }], { then: true, dur: 140, ease: "in" });
    play(done, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }], RM ? { then: true, dur: 150 } : { then: true, at: 60, spring: [0.42, 0.55] });
    copyT.current = window.setTimeout(() => {
      play(done, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.8)" }], { then: true, dur: 140, ease: "in" });
      play(idle, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "scale(1)" }], RM ? { then: true, dur: 150 } : { then: true, at: 60, spring: [0.4, 0.8] });
    }, 2000);
  }

  function whatsapp() {
    // straight to wa.me (lib/share's helper would append a second, unrelated link)
    window.open(`https://wa.me/?text=${encodeURIComponent(`${INVITE_TEXT}\n${ref.link}`)}`, "_blank", "noopener");
  }

  async function shareSheet() {
    // in the apps: the native share sheet (the Android WebView has no Web Share)
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (Capacitor.isNativePlatform()) {
        const { Share } = await import("@capacitor/share");
        await Share.share({ title: "Divasya", text: INVITE_TEXT, url: ref.link, dialogTitle: "Invite friends" });
        return;
      }
    } catch (e) {
      if (String((e as Error)?.message ?? "").toLowerCase().includes("cancel")) return;
    }
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: "Divasya", text: INVITE_TEXT, url: ref.link }); return; }
      catch (e) { if ((e as Error)?.name === "AbortError") return; }
    }
    say((await writeText(`${INVITE_TEXT} ${ref.link}`)) ? "Invite copied" : "Could not copy the link");
  }

  const left = LOTUS_GOAL - punya;
  const shownLink = ref.link.replace(/^https?:\/\//, "");

  return (
    <div ref={rootRef} className={s.page} data-i18n-new>
      <div ref={scrollRef} className={cx(s.scroll, "no-scrollbar")}>
        <header className={cx(s.hero, night && s.night)}>
          <div className={s.stage}>
            <div className={cx(s.layer, s.sky)} data-l="sky" data-k=".45">
              <img src="/horizon/sky.webp" alt="" />
              <div className={s.nightSky} />
              <div className={s.stars}>
                {night && STARS.map(([x, y, k], i) => (
                  <i key={i} data-star style={{ left: x, top: y, transform: `scale(${k})` }} />
                ))}
              </div>
            </div>
            {night ? (
              <div className={cx(s.layer, s.moon)} data-l="orb" data-k=".38"><img src="/chandra/moon.webp" alt="" /></div>
            ) : (
              <div className={cx(s.layer, s.sun)} data-l="orb" data-k=".38"><img src="/horizon/sun.webp" alt="" /></div>
            )}
            <div className={cx(s.layer, s.kailash)} data-l="kailash" data-k=".3"><img src="/horizon/kailash.webp" alt="" /></div>
            <div className={cx(s.layer, s.hills)} data-l="hills" data-k=".18"><img src="/horizon/hills.webp" alt="" /></div>
            <div className={cx(s.layer, s.ghat)} data-l="ghat" data-k=".06"><img src="/horizon/ghat.webp" alt="" /></div>
          </div>
          <div className={s.scrim} />
          <button type="button" className={s.back} onClick={back} aria-label="Back" data-press>
            <CaretLeft size={22} weight="bold" />
          </button>
          <h1 className={s.tLarge} data-title>Share Divasya,<br />earn Punya</h1>
        </header>

        <main className={s.wrap}>
          <section className={s.sec} data-seq aria-label="Your Punya">
            <div className={cx(s.card, s.balance)}>
              <div>
                <span className={cx(s.tag, s.tSmall)}>Your Punya</span>
                <span ref={balRef} className={s.n} translate="no">0</span>
                <p className={cx(s.tBody, left <= 0 && s.full)}>
                  {left <= 0 ? "Your lotus is fully open" : `${fmt(left)} more to open the full lotus`}
                </p>
              </div>
              <div className={s.lotus} data-lotus aria-hidden>
                <img className={s.base} src="/mandir/flowers/lotus.webp" alt="" />
                <img ref={bloomRef} className={s.bloom} src="/mandir/flowers/lotus.webp" alt="" />
              </div>
            </div>
          </section>

          <section className={s.sec} data-seq>
            <h2 className={s.tTitle}>Today&apos;s gift</h2>
            <GiftCard gift={ref.gift} claim={ref.claimGift} />
          </section>

          <section className={s.sec} data-seq>
            <div className={cx(s.card, s.code)}>
              <div>
                <span className={cx(s.tag, s.tSmall)}>Your invite link</span>
                <b className={s.link} translate="no">{shownLink}</b>
              </div>
              <button type="button" className={cx(s.btn, s.btnSmall, s.btnTonal, s.copy)} onClick={copy} data-press aria-live="polite">
                <span ref={idleRef} className={s.st}><Copy size={17} weight="bold" />Copy</span>
                <span ref={doneRef} className={cx(s.st, s.done)}><Check size={17} weight="bold" />Copied</span>
              </button>
            </div>
            <div className={s.actions}>
              <button type="button" className={cx(s.btn, s.btnPrimary)} onClick={whatsapp} data-press>
                <img src="/brand/whatsapp.svg" alt="" aria-hidden width={24} height={24} style={{ flex: "none" }} />
                Share on WhatsApp
              </button>
              <button type="button" className={cx(s.btn, s.btnTonal, s.shareIc)} onClick={shareSheet} data-press aria-label="Invite friends">
                <ShareNetwork size={22} weight="bold" />
              </button>
            </div>
          </section>

          <section className={s.sec} data-seq>
            <h2 className={s.tTitle}>How it works</h2>
            <ol className={cx(s.card, s.steps)}>
              <li>
                <img className={s.art} src="/mandir/bell.webp" alt="" />
                <b className={s.tHead}><em>1</em>Share your link</b>
              </li>
              <li>
                <img className={s.art} src="/home/tools/my-mandir.webp" alt="" />
                <b className={s.tHead}><em>2</em>Your friend joins Divasya</b>
              </li>
              {ref.rewardPerFriend != null && (
                <li>
                  <img className={s.art} src="/mandir/flowers/lotus.webp" alt="" />
                  <b className={s.tHead}><em>3</em>You earn {fmt(ref.rewardPerFriend)} Punya</b>
                </li>
              )}
            </ol>
          </section>

          {ref.rewards.length > 0 && (
            <section className={s.sec} data-seq>
              <h2 className={s.tTitle}>Redeem rewards</h2>
              <div className={s.rewards}>
                {ref.rewards.map((r) => (
                  <RewardCard key={r.id} r={r} punya={punya} redeem={ref.redeem} say={say} />
                ))}
              </div>
            </section>
          )}

          <section className={s.sec} data-seq>
            <h2 className={s.tTitle}>Your circle</h2>
            {ref.circle.length === 0 ? (
              <p className={cx(s.tBody, s.empty)}>Friends who join with your link appear here.</p>
            ) : (
              <div className={s.circle}>
                {ref.circle.map((f) => <FriendRow key={f.id} f={f} />)}
              </div>
            )}
          </section>
        </main>
      </div>

      {toast && <div key={toast.key} ref={toastRef} className={s.toast} role="status">{toast.msg}</div>}
    </div>
  );
}

function FriendRow({ f }: { f: CircleFriend }) {
  const joined = f.status === "joined";
  return (
    <div className={s.row}>
      <span className={s.av} translate="no">{f.name.trim().charAt(0).toUpperCase() || "?"}</span>
      <div className={s.who}>
        <b className={s.tHead} translate="no">{f.name}</b>
        <span className={s.tSmall}>{joined ? `Joined ${ago(f.at)}` : `Invited ${ago(f.at)}`}</span>
      </div>
      {joined
        ? f.earned != null && <span className={s.earned} translate="no">+{fmt(f.earned)}</span>
        : <span className={s.pending}>Pending</span>}
    </div>
  );
}

function RewardCard({ r, punya, redeem, say }: {
  r: Reward;
  punya: number;
  redeem: (id: string) => Promise<boolean>;
  say: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const footRef = useRef<HTMLDivElement>(null);
  const state = r.redeemed ? "got" : punya >= r.cost ? "redeem" : "need";
  const firstState = useRef(true);
  useEffect(() => {
    if (firstState.current) { firstState.current = false; return; }
    const el = footRef.current?.firstElementChild;
    if (el && !reduced()) play(el, [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "scale(1)" }], { spring: [0.42, 0.66] });
  }, [state]);

  async function onRedeem() {
    if (busy) return;
    setBusy(true);
    haptic("medium");
    try {
      if (await redeem(r.id)) { haptic("success"); say(`${r.name} is yours`); }
      else { haptic("error"); say("Could not redeem right now"); }
    } finally { setBusy(false); }
  }

  return (
    <div className={cx(s.card, s.rc)}>
      <img className={s.art} src={r.art} alt="" />
      <b className={s.tHead}>{r.name}</b>
      <span className={cx(s.cost, s.tBody)}>{fmt(r.cost)} Punya</span>
      <div ref={footRef} className={s.foot}>
        {state === "redeem" ? (
          <button type="button" className={cx(s.btn, s.btnSmall, s.btnPrimary, s.redeem)} onClick={onRedeem} disabled={busy} data-press>Redeem</button>
        ) : state === "got" ? (
          <span className={cx(s.got, s.tBody)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={CHECK_PATH} /></svg>
            Redeemed
          </span>
        ) : (
          <span className={cx(s.need, s.tBody)}>{fmt(r.cost - punya)} more needed</span>
        )}
      </div>
    </div>
  );
}

/** Today's gift: a silver scratch card. Locked (no gift, or no backend yet) it is plain foil. */
function GiftCard({ gift, claim }: { gift: Gift | null; claim: () => Promise<number | null> }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const prizeRef = useRef<HTMLElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const [claimed, setClaimed] = useState(!!gift?.claimed);
  const st = useRef({ down: false, done: !!gift?.claimed, moves: 0, last: null as { x: number; y: number } | null });
  const live = !!gift && !gift.claimed && !claimed;

  useEffect(() => {
    const cv = cvRef.current;
    if (!live || !cv) return;
    const paint = () => {
      if (st.current.done) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth, H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#B8BCC4"); g.addColorStop(0.5, "#ECEEF1"); g.addColorStop(1, "#A9ADB6");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255, 255, 255, .32)"; ctx.lineWidth = 1;
      for (let i = -H; i < W; i += 6) { ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke(); }
      ctx.fillStyle = "#1C1D20";
      ctx.font = `600 17px ${getComputedStyle(cv).fontFamily}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Scratch to reveal", W / 2, H / 2);
    };
    paint();
    void document.fonts?.ready.then(paint);
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [live]);

  function reveal() {
    const cv = cvRef.current;
    st.current.done = true; st.current.down = false;
    haptic("success");
    if (cv) { cv.style.pointerEvents = "none"; play(cv, [{ opacity: 1 }, { opacity: 0 }], { then: true, dur: 260, ease: "out" }); }
    const RM = reduced();
    if (!RM && prizeRef.current) play(prizeRef.current, [{ transform: "scale(.86)" }, { transform: "scale(1)" }], { spring: [0.5, 0.5] });
    if (noteRef.current) play(noteRef.current, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
      RM ? { at: 100, dur: 150, then: true } : { at: 160, spring: [0.5, 0.85], then: true });
    void claim();
    window.setTimeout(() => setClaimed(true), 300);
  }

  function scratch(e: RPointerEvent<HTMLCanvasElement>) {
    const cv = cvRef.current, S = st.current;
    if (!cv || !S.down || S.done) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const r = cv.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 44;
    const from = S.last ?? p;
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(p.x + 0.01, p.y); ctx.stroke();
    S.last = p;
    if (++S.moves % 5 === 0) {
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let clear = 0, all = 0;
      for (let i = 3; i < d.length; i += 4 * 23) { all++; if (d[i] === 0) clear++; }
      if (all && clear / all > 0.45) reveal();
    }
  }

  if (!gift) {
    return (
      <div className={cx(s.card, s.gift)}>
        <div className={s.foil}><LockSimple size={20} weight="bold" />Locked</div>
      </div>
    );
  }

  return (
    <div className={cx(s.card, s.gift)}>
      <div className={cx(s.prize, (gift.claimed || claimed) && s.claimed)}>
        <div>
          <b ref={prizeRef} translate="no">+{fmt(gift.amount)} Punya</b>
          <span ref={noteRef} className={s.tBody}>Added to your balance</span>
        </div>
      </div>
      {live && (
        <canvas
          ref={cvRef}
          aria-label="Scratch to reveal today's gift"
          onPointerDown={(e) => { st.current.down = true; st.current.last = null; e.currentTarget.setPointerCapture(e.pointerId); scratch(e); }}
          onPointerMove={scratch}
          onPointerUp={() => { st.current.down = false; st.current.last = null; }}
          onPointerCancel={() => { st.current.down = false; st.current.last = null; }}
        />
      )}
    </div>
  );
}
