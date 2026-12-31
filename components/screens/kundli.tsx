"use client";

// Your Horoscope (Janma Kundli), the free page with the complete report
// locked. Built from the signed-off design preview design-preview/kundli-free
// (.html/.css/.js), keeping the chart of design-preview/kundli.html: a black-ink
// North Indian chart with measured label placement that flips between the Birth
// and Marriage charts. Then, in the design's order: who you are, where the
// planets sit, a quick summary, the planet period, the checks, lucky signs and
// the locked report, with the purchase block after the chart and at the end.
// Every value comes from the real engine at /api/kundli; the paragraphs are
// short templates chosen by sign or house (components/kundli/kundli-free-text).
// After purchase ("kundli_complete") the server writes the report stage by
// stage (components/kundli/use-kundli-report), and the PDF downloads from here.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowDown, Briefcase, CaretLeft, CaretUp, Check, Heart, Heartbeat, LockKey, ShareNetwork, Sparkle, Wallet,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import s from "../kundli/kundli.module.css";
import { Planet3D, type GrahaId } from "../kundli/planet3d";
import { NorthChart, type ChartItem } from "../kundli/north-chart";
import { H, centroid, houseOf, signOfHouse } from "../kundli/chart-geometry";
import { GRAHA_IDS, PLANET, PLANET_COLOR, RASHIS_SA, SIGN, signArt } from "../kundli/astro-text";
import { NAKSHATRAS_SA, T, nakName, strengthName, yogaName, type KT } from "../kundli/kundli-text";
import { ExplainThis } from "../explain-this";
import {
  AREA_HOUSE, AREA_TEXT, ASC_TEXT, DASHA_YEARS, F, LUCKY, MOON_TEXT, NAK_LORD, SIGN_LORD, STAR_TEXT,
  type Area, type FT,
} from "../kundli/kundli-free-text";
import { STAGES, useKundliReport } from "../kundli/use-kundli-report";
import { shareOnPhone } from "../kundli/pdf-report";
import { sadeSati } from "../transits/sky";
import { mangalDosha } from "@/lib/matching/mangal";
import { buyPremium, usePremiumAccess } from "@/lib/premium-client";
import { feel, once } from "@/lib/feel";
import { shortHash } from "@/lib/feel-moments";
import { hapticAt } from "@/lib/motion";

interface KundliData {
  precision: string; timingGrade: boolean; approximate: boolean; ayanamsa: number;
  place?: string | null;
  lagna: { sign: string; signIndex: number; deg: number };
  moon: { sign: string; nakshatra: string; pada: number };
  grahas: Record<string, {
    sign: string; signIndex: number; house: number; deg: number; nakshatra: string; pada: number; dignity: string;
    retrograde: boolean; combust: boolean; navamsa: string; navamsaIndex: number; vargottama: boolean;
  }>;
  chart: { lagnaIndex: number; navamsaLagnaIndex: number; placements: { id: string; abbr: string; deg: number; rasiSign: number; navamsaSign: number; retro: boolean; combust: boolean }[] };
  charaKarakas: Record<string, string>;
  arudhaLagna: string;
  yogas: string[];
  ashtakavarga: { savTotal: number; sav: number[]; bavTotals: Record<string, number> };
  currentDasha: string;
  mahadashas: { lord: string; from: string; to: string }[];
}

type Mode = "d1" | "d9";
type View = "free" | "gen" | "ready";
type Dl = "idle" | "busy" | "done";
type Placed = { id: GrahaId; d1: number; d9: number; retro: boolean; combust: boolean; vargottama: boolean; nak: string; dig: string };

const PRODUCT = "kundli_complete" as const;
// every chart has its own light rainbow colour; the peeking card wears the colour of the chart it opens
const CHART_TINT: Record<Mode, string> = { d1: "#ECE4FA", d9: "#FDE4E4" };
const CHART_PATH = "M0 0H300V300H0ZM0 0L300 300M300 0L0 300M150 0L300 150L150 300L0 150Z";
const MINI_LINES: [string, number][] = [["M0 0H300V300H0Z", 1200], ["M0 0L300 300", 425], ["M300 0L0 300", 425], ["M150 0L300 150L150 300L0 150Z", 850]];
const AREA_ICON: Record<Area, ReactNode> = {
  career: <Briefcase size={24} />, love: <Heart size={24} />, health: <Heartbeat size={24} />, money: <Wallet size={24} />,
};
type ErrKey = "failed" | "needPlace" | "startFailed" | { raw: string };
const errWords = (e: ErrKey | null, W: FT): string | null =>
  e == null ? null : typeof e === "string" ? W[e] : e.raw;
const isGraha = (x: string): x is GrahaId => (GRAHA_IDS as string[]).includes(x);
/** What the plain-words reading is given: chart facts only, no name and no birth date. */
function explainPayload(k: KundliData): Record<string, unknown> {
  return {
    lagna: k.lagna.sign,
    moon: k.moon.sign,
    nakshatra: `${k.moon.nakshatra} (pada ${k.moon.pada})`,
    currentDasha: k.currentDasha,
    yogas: k.yogas,
    grahas: Object.fromEntries(GRAHA_IDS.filter((id) => k.grahas[id]).map((id) => {
      const g = k.grahas[id];
      return [id, { sign: g.sign, house: g.house, dignity: g.dignity, retrograde: g.retrograde }];
    })),
    approximate: k.approximate,
  };
}
const yearOf = (iso: string) => { const d = new Date(iso); return d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12; };
const YEAR_MS = 365.25 * 86400000;

/** The chart's planets, shaped for the screen. */
function placedOf(k: KundliData): Placed[] {
  return GRAHA_IDS.flatMap((id) => {
    const pl = k.chart.placements.find((x) => x.id === id);
    const g = k.grahas[id];
    if (!pl || !g) return [];
    return [{ id, d1: pl.rasiSign, d9: pl.navamsaSign, retro: pl.retro, combust: g.combust, vargottama: g.vargottama, nak: g.nakshatra, dig: g.dignity }];
  });
}

/** Flat mini chart: a coloured dot per planet (the generating and ready screens). */
function MiniChart({ k, drawing, dots }: { k: KundliData | null; drawing?: boolean; dots?: boolean }) {
  const P = k ? placedOf(k) : [];
  const lagna = k?.chart.lagnaIndex ?? 0;
  const groups: Record<number, Placed[]> = {};
  P.forEach((p) => (groups[houseOf(p.d1, lagna)] ||= []).push(p));
  let n = 0;
  return (
    <div className={`${s.fMini} ${drawing ? s.fDrawing : ""} ${dots ? s.fDots : ""}`} aria-hidden="true">
      <svg viewBox="-4 -4 308 308">
        {drawing
          ? MINI_LINES.map(([d, len], i) => (
            <path key={d} d={d} className={s.fMiniLn} style={{ strokeDasharray: len, strokeDashoffset: len, animationDelay: `${i * 0.15}s` }} />
          ))
          : <path d={CHART_PATH} className={s.fMiniLn} />}
        {Object.entries(groups).flatMap(([h, g]) => {
          const [cx, cy] = centroid(H[+h]);
          const side = [3, 5, 9, 11].includes(+h);
          return g.map((p, i) => {
            const o = (i - (g.length - 1) / 2) * 24;
            return (
              <circle key={p.id} className={s.fDot} style={{ "--i": n++ } as CSSProperties}
                cx={side ? cx : cx + o} cy={side ? cy + o : cy} r={9.5} fill={PLANET_COLOR[p.id]} />
            );
          });
        })}
      </svg>
    </div>
  );
}

export function KundliScreen() {
  const { back, go, profile, user, lang, haptic } = useApp();
  const L = T[lang] as KT;
  const W = F[lang] as FT;
  const [k, setK] = useState<KundliData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<View>("free");

  useEffect(() => {
    if (!profile?.dob) {
      // A guest has no profile to add anything to — say what actually helps.
      setErr(user ? "needProfile" : "needSignIn");
      return;
    }
    setErr(null);
    const q = new URLSearchParams({ dob: profile.dob });
    if (profile.tob) q.set("tob", profile.tob);
    if (profile.birthplace) q.set("place", profile.birthplace);
    let alive = true;
    fetch(`/api/kundli?${q}`)
      .then((r) => r.json())
      .then((d) => { if (!alive) return; if (d.error) setErr(String(d.error)); else setK(d); })
      .catch(() => { if (alive) setErr("failed"); });
    return () => { alive = false; };
  }, [profile?.dob, profile?.tob, profile?.birthplace, user]);

  // ---------- the complete report ----------
  const report = useKundliReport(user?.id ?? null);
  const access = usePremiumAccess(PRODUCT);
  const [busy, setBusy] = useState(false);
  // an error is kept as which message it is and worded at render, so a
  // language switch rewords it on the spot (a server's own message stays as sent)
  const [buyErrKey, setBuyErr] = useState<ErrKey | null>(null);
  const buyErr = errWords(buyErrKey, W);

  // a report found writing on opening resumes on its own screen; a finished one moves on to "ready"
  const lastPhase = useRef(report.phase);
  const { phase, dismissFailed } = report;
  useEffect(() => {
    const was = lastPhase.current;
    lastPhase.current = phase;
    if (was === "idle" && phase === "generating") setView("gen");
    if (phase === "failed") { feel("error"); setBuyErr("failed"); setView("free"); dismissFailed(); }
    if (phase === "done" && was !== "done" && was !== "idle") {
      feel("reportReady");
      const t = window.setTimeout(() => setView((v) => (v === "gen" ? "ready" : v)), 1100);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, dismissFailed]);

  const buy = useCallback(async () => {
    if (busy) return;
    setBuyErr(null);
    if (!user) { go("signin"); return; }
    if (!profile?.dob || !profile.birthplace) { setBuyErr("needPlace"); return; }
    haptic(12);
    setBusy(true);
    try {
      if (access.locked) {
        const paid = await buyPremium(PRODUCT, profile.name);
        if (!paid) return;
      }
      const ok = await report.start({ name: profile.name ?? "", dob: profile.dob, tob: profile.tob || null, place: profile.birthplace });
      if (!ok) { setBuyErr("startFailed"); return; }
      setView("gen");
    } catch (e) {
      feel("error");
      setBuyErr({ raw: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }, [busy, user, go, profile, haptic, access.locked, report]);

  // ---------- download and share ----------
  const [dl, setDl] = useState<Dl>("idle");
  const [dlErrKey, setDlErr] = useState<ErrKey | null>(null);
  const dlErr = errWords(dlErrKey, W);
  const [link, setLink] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<number | undefined>(undefined);
  const say = (t: string) => { setToast(t); clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(null), 2200); };
  const title = W.shareTitle(profile?.name ?? "");

  // The first time a chart loads for these birth details: the chart draws itself
  // in (its own line animation) with a light tap as the lines go down, then the
  // done chime and a short caption. Once per profile on this device.
  const kundliKey = k && profile?.dob ? shortHash(`${profile.dob}|${profile.tob ?? ""}|${profile.birthplace ?? ""}`) : null;
  useEffect(() => {
    if (!kundliKey || view !== "free" || !once("kundli-ready", user?.id ?? "guest", kundliKey)) return;
    const cancels = [hapticAt("light", 250), hapticAt("light", 800), hapticAt("light", 1350)];
    const t = window.setTimeout(() => { feel("reportReady"); say("Your Kundli is ready"); }, 1900);
    return () => { cancels.forEach((c) => c()); window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kundliKey]);

  const download = async () => {
    if (dl === "busy") return;
    haptic(10);
    setDl("busy"); setDlErr(null); setLink(null);
    const started = Date.now();
    const url = await report.fileUrl();
    if (!url) { setDl("idle"); setDlErr("failed"); return; }
    let ok = true;
    const shared = await shareOnPhone(url, W.file, title);
    if (shared === false) ok = false;
    else if (shared === null) { const w = window.open(url, "_blank"); if (!w) setLink(url); }
    // the fill runs its course even when the server is quicker
    window.setTimeout(() => {
      if (!ok) { setDl("idle"); return; }
      setDl("done"); haptic([10, 40, 10]);
      window.setTimeout(() => setDl("idle"), 2600);
    }, Math.max(0, 1600 - (Date.now() - started)));
  };

  const shareFamily = async () => {
    haptic(8);
    const url = await report.fileUrl();
    if (!url) { say(W.failed); return; }
    const shared = await shareOnPhone(url, W.file, title);
    if (shared !== null) return;
    try {
      if (navigator.share) { await navigator.share({ title, text: W.shareText, url }); return; }
      await navigator.clipboard?.writeText(url);
      say(W.copied);
    } catch { /* closed the sheet */ }
  };

  const shareChart = useCallback(async () => {
    if (!k) return;
    haptic(8);
    const moon = k.grahas.moon?.signIndex ?? RASHIS_SA.indexOf(k.moon.sign);
    const text = L.shareText(SIGN[lang][k.lagna.signIndex], SIGN[lang][moon], nakName(k.moon.nakshatra, lang));
    try {
      if (navigator.share) await navigator.share({ title: L.title, text });
      else await navigator.clipboard?.writeText(text);
    } catch { /* closed the sheet */ }
  }, [k, L, lang, haptic]);

  const errText = err === "needProfile" ? L.needProfile : err === "needSignIn" ? L.needSignIn : err === "failed" ? L.failed : err;

  // ---------- the download button (ready screen and in place of the purchase block) ----------
  const dlButton = (
    <>
      <button className={`${s.fBuy} ${dl === "busy" ? s.fDlBusy : ""} ${dl === "done" ? s.fDlDone : ""}`} onClick={download} disabled={dl === "busy"}>
        <i className={s.fDlFill} />
        <span>{dl === "busy" ? W.saving : dl === "done" ? W.saved : W.download}</span>
        <ArrowDown size={18} weight="bold" />
      </button>
      {link && <a className={s.fLink} href={link} target="_blank" rel="noopener noreferrer">{W.openIt}</a>}
      {dlErr && <p className={s.fErr}>{dlErr}</p>}
    </>
  );

  return (
    <div className={`${s.root} ${lang === "hi" ? s.hi : ""}`}>
      <div className={s.head}>
        <button className={s.ic} onClick={view === "free" ? back : () => setView("free")} aria-label={L.back}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{L.title}</div>
        <button className={s.ic} onClick={shareChart} aria-label={L.share} style={{ visibility: k && view === "free" ? "visible" : "hidden" }}>
          <ShareNetwork size={20} />
        </button>
      </div>

      {view === "gen" ? (
        <GenView k={k} phase={report.phase} stage={report.stage} progress={report.progress} onRetry={report.resume} />
      ) : view === "ready" ? (
        <div className={`${s.scroll} ${s.fReady}`}>
          <MiniChart k={k} />
          <h1 className={s.fGenH}>{W.readyH}</h1>
          {dlButton}
          <button className={s.fShare} onClick={shareFamily}><ShareNetwork size={19} /><span>{W.shareFamily}</span></button>
        </div>
      ) : k ? (
        <KundliBody
          k={k}
          phase={report.phase}
          canSell={access.visible}
          locked={access.locked}
          price={access.price}
          busy={busy}
          buyErr={buyErr}
          onBuy={buy}
          onOpenGen={() => setView("gen")}
          dlButton={dlButton}
        />
      ) : (
        <div className={s.scroll}>
          <p className={s.msg}>{errText ?? L.loading}</p>
        </div>
      )}
      {toast && <div className={s.fToast}>{toast}</div>}
    </div>
  );
}

function GenView({ k, phase, stage, progress, onRetry }: { k: KundliData | null; phase: string; stage: string | null; progress: number; onRetry: () => void }) {
  const { lang } = useApp();
  const W = F[lang] as FT;
  const done = phase === "done";
  const at = done ? STAGES.length : Math.max(0, STAGES.indexOf((stage ?? "chart") as (typeof STAGES)[number]));
  const width = done ? 1 : Math.max(progress, Math.min(at + 0.6, STAGES.length) / STAGES.length);
  return (
    <div className={`${s.scroll} ${s.fGen}`}>
      <MiniChart k={k} drawing dots={at >= 1} />
      <h1 className={s.fGenH}>{W.writing}</h1>
      <div className={s.fProg}><i style={{ width: `${width * 100}%` }} /></div>
      <ol className={s.fStages}>
        {W.stages.map((label, i) => (
          <li key={i} className={`${s.fStage} ${i < at ? s.fStageDone : ""} ${i === at && !done ? s.fStageNow : ""}`}>
            <span className={s.fStageDot}><Check size={13} weight="bold" /></span>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      {phase === "stalled" && (
        <>
          <p className={s.fErr}>{W.stalled}</p>
          <button className={s.fRetry} onClick={onRetry}>{W.retry}</button>
        </>
      )}
    </div>
  );
}

function KundliBody({ k, phase, canSell, locked, price, busy, buyErr, onBuy, onOpenGen, dlButton }: {
  k: KundliData;
  phase: string;
  canSell: boolean;
  locked: boolean;
  price: number | null;
  busy: boolean;
  buyErr: string | null;
  onBuy: () => void;
  onOpenGen: () => void;
  dlButton: ReactNode;
}) {
  const { lang, haptic, profile } = useApp();
  const L = T[lang] as KT;
  const W = F[lang] as FT;
  const S = SIGN[lang];
  const PN = PLANET[lang];

  // ---------- the real chart ----------
  const P = useMemo(() => placedOf(k), [k]);
  const LAGNA: Record<Mode, number> = { d1: k.chart.lagnaIndex, d9: k.chart.navamsaLagnaIndex };
  const lagna = LAGNA.d1;
  const moonSign = k.grahas.moon?.signIndex ?? Math.max(0, RASHIS_SA.indexOf(k.moon.sign));
  const signOf = (id: GrahaId) => P.find((p) => p.id === id)?.d1 ?? -1;
  const houseOfPlanet = (id: GrahaId) => houseOf(signOf(id), lagna);

  const [mode, setMode] = useState<Mode>("d1");
  const [sel, setSel] = useState<GrahaId>("moon");
  const [flash, setFlash] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [coach, setCoach] = useState<"off" | "on" | "out">("off");

  const scrollRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current = []; }, []);

  const items: ChartItem[] = P.map((p) => ({ id: p.id, sign: p[mode], retro: p.retro, name: PN[p.id], color: PLANET_COLOR[p.id] }));
  const cur = P.find((p) => p.id === sel) ?? P[0];
  const curSign = cur ? cur[mode] : 0;
  const curHouse = houseOf(curSign, LAGNA[mode]);
  const litHouse = flash ?? (introDone ? curHouse : null);

  // ---------- selection: a planet on the chart or the dial fills the console ----------
  const dialLock = useRef(false);
  const lastDial = useRef<string | null>(null);
  const pick = useCallback((id: GrahaId, fromChart: boolean) => {
    setSel(id);
    setFlash(null);
    if (fromChart) {
      const dial = dialRef.current;
      const d = dial?.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (dial && d) {
        dialLock.current = true; lastDial.current = id;
        dial.scrollTo({ left: d.offsetLeft - (dial.clientWidth - d.offsetWidth) / 2, behavior: "smooth" });
        window.setTimeout(() => { dialLock.current = false; }, 700);
      }
    }
  }, []);
  const tapHouse = (h: number) => {
    haptic(10);
    const here = P.filter((p) => houseOf(p[mode], LAGNA[mode]) === h);
    if (here.length) pick(here[(here.findIndex((p) => p.id === sel) + 1) % here.length].id, true);
    else setFlash(h);
  };
  const onDialScroll = () => {
    const dial = dialRef.current;
    if (!dial || dialLock.current) return;
    const mid = dial.scrollLeft + dial.clientWidth / 2;
    let id: string | undefined, bd = 1e9;
    for (const d of Array.from(dial.querySelectorAll<HTMLElement>("[data-id]"))) {
      const dd = Math.abs(d.offsetLeft + d.offsetWidth / 2 - mid);
      if (dd < bd) { bd = dd; id = d.dataset.id; }
    }
    if (id && id !== lastDial.current && isGraha(id)) { lastDial.current = id; haptic(6); pick(id, false); }
  };

  // ---------- opening sequence ----------
  useEffect(() => {
    P.forEach((_, i) => later(() => { setShown(i + 1); haptic(5); }, 900 + i * 110));
    later(() => {
      setIntroDone(true);
      pick("moon", true);
      later(() => {
        let seen = false;
        try { seen = !!localStorage.getItem("kd-coach-seen"); } catch { /* storage blocked */ }
        if (!seen) setCoach("on");
      }, 600);
    }, 900 + P.length * 110 + 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // first visit: the coach mark leaves after 6s, a touch on the chart, or a scroll
  useEffect(() => {
    if (coach !== "on") return;
    const done = () => {
      setCoach("out");
      try { localStorage.setItem("kd-coach-seen", "1"); } catch { /* storage blocked */ }
      window.setTimeout(() => setCoach("off"), 400);
    };
    const t = window.setTimeout(done, 6000);
    const wrap = wrapRef.current, sc = scrollRef.current;
    wrap?.addEventListener("pointerdown", done, { once: true, passive: true });
    sc?.addEventListener("scroll", done, { once: true, passive: true });
    return () => { clearTimeout(t); wrap?.removeEventListener("pointerdown", done); sc?.removeEventListener("scroll", done); };
  }, [coach]);

  // the chart flips like a card (tap the peeking card or swipe)
  const chartRef = useRef<HTMLDivElement>(null);
  const flipping = useRef(false);
  const flip = () => {
    const el = chartRef.current;
    if (flipping.current || !el) return;
    flipping.current = true;
    haptic([12, 40, 12]);
    el.classList.add(s.flipOut);
    window.setTimeout(() => {
      setMode((m) => (m === "d1" ? "d9" : "d1"));
      setFlash(null);
      el.classList.remove(s.flipOut);
      el.classList.add(s.flipIn);
      void el.offsetWidth;
      el.classList.remove(s.flipIn);
      window.setTimeout(() => { flipping.current = false; }, 260);
    }, 230);
  };
  const swipe = useRef<{ x: number | null; swiped: boolean }>({ x: null, swiped: false });
  const other: Mode = mode === "d1" ? "d9" : "d1";
  const desc = mode === "d1" ? L.desc.d1(S[LAGNA.d1]) + (k.approximate ? L.approx : "") : L.desc.d9();
  const flags = cur ? [cur.retro && L.retro, cur.combust && L.combust, cur.vargottama && L.vargottama].filter(Boolean) as string[] : [];
  const roll = (key: string | number, text: string) => <b key={key} className={s.roll}>{text}</b>;
  const explain = useMemo(() => explainPayload(k), [k]);

  // ---------- key planets (Jaimini karakas) ----------
  const arudha = RASHIS_SA.indexOf(k.arudhaLagna);
  const KAR: ({ planet: GrahaId } | { sign: number })[] = [
    ...(["AK", "AmK", "DK"] as const).map((r) => { const g = k.charaKarakas[r]; return isGraha(g) ? { planet: g } : { sign: -1 }; }),
    { sign: arudha },
  ];

  // ---------- strength by sign ----------
  const SAV = k.ashtakavarga.sav ?? [];
  const top = Math.max(...SAV, 16);
  const [bar, setBar] = useState<number | null>(null);
  const [eqUp, setEqUp] = useState(false);
  const eqRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = eqRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { setEqUp(true); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ---------- birth details ----------
  const born = useMemo(() => {
    const loc = lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN";
    const dob = profile?.dob ? new Date(`${profile.dob}T00:00:00`) : null;
    const date = dob && !Number.isNaN(dob.getTime()) ? dob.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" }) : "";
    let time = W.timeUnknown;
    const m = profile?.tob?.match(/^(\d{1,2}):(\d{2})/);
    if (m) time = new Date(2000, 0, 1, +m[1], +m[2]).toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit", hour12: true });
    const place = (profile?.birthplace || k.place || "").split(",")[0].trim();
    return { date, time, place };
  }, [profile?.dob, profile?.tob, profile?.birthplace, k.place, lang, W.timeUnknown]);

  // ---------- planet periods ----------
  const DASHA = useMemo(() => k.mahadashas.slice(0, 9).filter((m) => isGraha(m.lord)).map((m) => ({
    id: m.lord as GrahaId, a: yearOf(m.from), b: yearOf(m.to), from: m.from, ya: m.from.slice(0, 4), yb: m.to.slice(0, 4),
  })), [k]);
  const NOW = yearOf(new Date().toISOString());
  const nowI = DASHA.findIndex((d) => NOW >= d.a && NOW < d.b);
  const curD = nowI >= 0 ? DASHA[nowI] : null;
  const nextD = nowI >= 0 ? DASHA[nowI + 1] ?? null : null;

  // ---------- checks ----------
  const mangal = useMemo(() => {
    const mars = signOf("mars"), venus = signOf("venus");
    if (mars < 0 || venus < 0) return null;
    return mangalDosha({ mars, lagna: k.approximate ? null : lagna, moon: moonSign, venus }).manglik;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [P, lagna, moonSign, k.approximate]);
  const sade = useMemo(() => { try { return sadeSati(moonSign); } catch { return null; } }, [moonSign]);
  const sadeOn = !!sade && !!sade.start && !!sade.end;
  const sadeA = sade?.start ? String(sade.start.getFullYear()) : "";
  const sadeB = sade?.end ? String(sade.end.getFullYear()) : "";
  const sadeText = sadeOn ? W.satOn(sadeA, sadeB) : sade?.next ? W.satNext(String(sade.next.getFullYear())) : W.satOff;
  const serpent = k.yogas.includes("Kala Sarpa Yoga");

  // ---------- who you are ----------
  const nakI = NAKSHATRAS_SA.indexOf(k.moon.nakshatra);
  const starLord = nakI >= 0 ? NAK_LORD[nakI % 9] : null;
  const starName = nakName(k.moon.nakshatra, lang);
  const pillars = [
    { tag: W.moonSign, value: S[moonSign], art: signArt(moonSign), text: MOON_TEXT[lang][moonSign] },
    { tag: W.asc, value: S[lagna], art: signArt(lagna), text: ASC_TEXT[lang][lagna] },
    { tag: W.star, value: starName, art: null, text: starLord ? W.starIntro(starName, PN[starLord]) + STAR_TEXT[lang][starLord] : "" },
  ];

  // the Ascendant's own star, from its longitude (only when the engine's degree is the full sidereal longitude)
  const ascStar = (() => {
    const d = k.lagna.deg;
    if (!(d >= 0 && d < 360) || Math.floor(d / 30) !== k.lagna.signIndex) return "";
    return nakName(NAKSHATRAS_SA[Math.floor((d * 27) / 360) % 27], lang);
  })();

  // ---------- quick summary ----------
  const summary = (Object.keys(AREA_HOUSE) as Area[]).map((area) => {
    const h = AREA_HOUSE[area];
    const here = P.filter((p) => houseOf(p.d1, lagna) === h).map((p) => PN[p.id]);
    const lord = SIGN_LORD[signOfHouse(h, lagna)];
    const lordHouse = houseOfPlanet(lord);
    const first = here.length ? W.occupied(here, h) : W.empty(h, PN[lord], lordHouse);
    return { area, text: `${first} ${AREA_TEXT[lang][area][lordHouse] ?? ""}`.trim() };
  });

  // ---------- lucky signs: the Ascendant ruler's colour and weekday ----------
  const ascLord = SIGN_LORD[lagna];
  const lucky = LUCKY[ascLord];
  const [luckyColour, luckyDay] = lucky[lang];

  // ---------- the locked report, titled with this chart ----------
  const cards = useMemo(() => {
    const out: { t: string; p: string }[] = [];
    if (nextD) {
      // the turn: the next period opens with its own first sub-period (years x years / 120)
      const a = new Date(nextD.from);
      const b = new Date(a.getTime() + ((DASHA_YEARS[nextD.id] * DASHA_YEARS[nextD.id]) / 120) * YEAR_MS);
      const ya = String(a.getFullYear()), yb = String(b.getFullYear());
      out.push({ t: W.careerT(ya, yb), p: W.careerP(PN[nextD.id], ya) });
    }
    out.push({ t: W.marriageT, p: W.marriageP(PN[SIGN_LORD[signOfHouse(7, lagna)]]) });
    if (curD) out.push({ t: W.monthT(PN[curD.id]), p: W.monthP(curD.yb) });
    if (mangal) out.push({ t: W.remMarsT, p: W.remMarsP });
    else if (sadeOn) out.push({ t: W.remSatT, p: W.remSatP(sadeA, sadeB) });
    else if (curD) out.push({ t: W.remDashaT(PN[curD.id]), p: W.remDashaP(curD.yb) });
    const ex = P.find((p) => p.dig === "exalted");
    const own = P.find((p) => p.dig === "own" || p.dig === "moolatrikona");
    out.push({
      t: W.planetsT,
      p: ex ? W.planetsExalted(PN[ex.id], houseOf(ex.d1, lagna)) : own ? W.planetsOwn(PN[own.id], houseOf(own.d1, lagna)) : W.planetsAny,
    });
    out.push({ t: W.housesT, p: W.housesP });
    const good = k.yogas.filter((y) => y !== "Kemadruma Yoga" && y !== "Kala Sarpa Yoga");
    if (good.length) out.push({ t: W.yogaT, p: W.yogaP(yogaName(good[0], lang)) });
    out.push({ t: W.gemT, p: W.gemP(PN[ascLord]) });
    return out;
  }, [nextD, curD, mangal, sadeOn, sadeA, sadeB, P, k.yogas, lagna, ascLord, W, PN, lang]);

  const offerList = [
    ...(cards[0] && nextD ? [cards[0].t] : []),
    W.marriageT,
    ...(curD ? [W.monthT(PN[curD.id])] : []),
    W.offerPlanets,
    W.offerGem,
  ];

  // ---------- the purchase block, or the report itself once written ----------
  const endRef = useRef<HTMLDivElement>(null);
  const toEnd = () => { haptic(8); endRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); };
  const writing = phase === "generating" || phase === "stalled";
  const sell = canSell && phase !== "done";
  const slot = phase === "done" ? (
    <section className={s.fOffer}>
      <h2 className={s.fOfferH}>{W.readyH}</h2>
      {dlButton}
    </section>
  ) : writing ? (
    <section className={s.fOffer}>
      <h2 className={s.fOfferH}>{W.offerH}</h2>
      <button className={s.fBuy} onClick={onOpenGen}><span>{W.writingBtn}</span></button>
    </section>
  ) : canSell ? (
    <section className={s.fOffer}>
      <h2 className={s.fOfferH}>{W.offerH}</h2>
      <ul>{offerList.map((t) => <li key={t}><Check size={17} weight="bold" />{t}</li>)}</ul>
      <button className={s.fBuy} onClick={onBuy} disabled={busy}>
        <span>{busy ? W.opening : locked && price != null ? W.buy(price.toLocaleString("en-IN")) : price != null ? W.create : W.buyFree}</span>
      </button>
      {buyErr ? <p className={s.fErr}>{buyErr}</p> : <p className={s.fNote}>{W.note}</p>}
    </section>
  ) : null;
  const why = (show: boolean) => show && (sell || phase === "done") ? (
    <button className={s.fWhy} onClick={toEnd}><LockKey size={16} weight="bold" /><span>{W.why}</span></button>
  ) : null;

  return (
    <div ref={scrollRef} className={s.scroll}>
      {/* birth details */}
      <div className={s.fBorn}>
        <div><span>{W.born}</span><b>{born.date}</b></div>
        <div><span>{W.time}</span><b>{born.time}</b></div>
        <div><span>{W.place}</span><b>{born.place}</b></div>
      </div>

      {/* the chart, Birth and Marriage */}
      <div ref={wrapRef} className={`${s.chartwrap} ${s.fChartwrap} ${coach === "on" ? s.coach : ""}`}>
        <div
          ref={chartRef}
          className={`${s.chart} ${s.draw}`}
          onPointerDown={(e) => { swipe.current = { x: e.clientX, swiped: false }; }}
          onPointerUp={(e) => {
            const x = swipe.current.x;
            if (x !== null && Math.abs(e.clientX - x) > 50) { swipe.current.swiped = true; flip(); }
            swipe.current.x = null;
          }}
          onClickCapture={(e) => { if (swipe.current.swiped) { e.stopPropagation(); e.preventDefault(); swipe.current.swiped = false; } }}
        >
          <NorthChart
            items={items}
            lagna={LAGNA[mode]}
            ascLabel={L.asc}
            sel={introDone ? sel : null}
            litHouse={litHouse}
            shown={shown}
            draw
            onPlanet={(id) => pick(id, true)}
            onHouse={tapHouse}
          />
        </div>
        <button className={s.peek} style={{ background: CHART_TINT[other] }} onClick={flip} aria-label={L.peek(L[other])}>
          <span className={s.nudge}><CaretUp size={15} weight="bold" /></span>
          <b>{L.peek(L[other])}</b>
        </button>
        {coach !== "off" && <div className={`${s.hint} ${coach === "out" ? s.hintOut : ""}`}>{L.hint}</div>}
      </div>
      <p className={s.desc}><span key={mode + lang} className={s.roll}>{desc}</span></p>

      {slot && <div className={s.fSlotTop}>{slot}</div>}

      {/* who you are */}
      <h2 className={s.h2}>{W.who}</h2>
      <div className={s.fPillars}>
        {pillars.map((p) => (
          <div key={p.tag} className={s.fPillar}>
            <span className={s.tag}>{p.tag}</span>
            <div className={s.fPillarTop}>
              <b>{p.value}</b>
              {p.art ? <img className={s.fPillarArt} src={p.art} alt="" /> : <i className={s.fStarArt}><Sparkle size={38} weight="duotone" /></i>}
            </div>
            {p.text && <p>{p.text}</p>}
          </div>
        ))}
      </div>

      {/* planet dial and console: tap a planet on the chart or turn the dial */}
      <div ref={dialRef} className={s.dial} onScroll={onDialScroll}>
        <span className={s.pad} />
        {P.map((p) => (
          <button key={p.id} data-id={p.id} className={`${s.dp} ${introDone && sel === p.id ? s.dpOn : ""}`} onClick={() => pick(p.id, true)}>
            <i className={s.dpOrb}><Planet3D id={p.id} size={50} fast={introDone && sel === p.id} /></i>
            <span className={s.pn}>{PN[p.id]}</span>
          </button>
        ))}
        <span className={s.pad} />
      </div>
      {cur && (
        <div className={s.console}>
          <div className={`${s.cell} ${s.cellSign}`}><span className={s.tag}>{L.sign}</span><img className={s.cart} src={signArt(curSign)} alt="" />{roll(`s${curSign}${lang}`, S[curSign])}</div>
          <div className={s.cell}><span className={s.tag}>{L.house}</span>{roll(`h${curHouse}`, String(curHouse))}<small>{L.houses[curHouse]}</small></div>
          <div className={s.cell}><span className={s.tag}>{L.nakshatra}</span>{roll(`n${cur.id}${lang}`, nakName(cur.nak, lang))}</div>
          <div className={s.cell}><span className={s.tag}>{L.strength}</span>{roll(`d${cur.id}${lang}`, strengthName(cur.dig, lang))}</div>
        </div>
      )}
      <div className={s.flags}>{flags.map((f) => <span key={f}>{f}</span>)}</div>

      {/* "Would you like help understanding this?": the chart in plain words */}
      <div className={s.explain}>
        <ExplainThis kind="kundli" payload={explain} />
      </div>

      {/* where the planets sit */}
      <h2 className={s.h2}>{W.where}</h2>
      <div className={s.fTable}>
        <div className={`${s.fTr} ${s.fTh}`}>{W.th.map((h) => <span key={h}>{h}</span>)}</div>
        <div className={s.fTr}><span>{L.lagna}</span><span>{S[lagna]}</span><span>1</span><span>{ascStar}</span></div>
        {P.map((p) => (
          <div key={p.id} className={s.fTr} style={{ "--c": PLANET_COLOR[p.id] } as CSSProperties}>
            <span>{PN[p.id]}</span><span>{S[p.d1]}</span><span>{houseOf(p.d1, lagna)}</span><span>{nakName(p.nak, lang)}</span>
          </div>
        ))}
      </div>

      {/* quick summary */}
      <h2 className={s.h2}>{W.summary}</h2>
      <div className={s.fSum}>
        {summary.map((x) => (
          <div key={x.area} className={s.fSumI}>{AREA_ICON[x.area]}<b>{W.area[x.area]}</b><p>{x.text}</p></div>
        ))}
      </div>

      {/* planet period: name and end year only */}
      {curD && (() => {
        const [a, b, c] = W.periodLine(PN[curD.id], curD.yb);
        return (
          <>
            <h2 className={s.h2}>{W.period}</h2>
            <div className={s.fPeriod}>
              <Planet3D id={curD.id} size={62} />
              <p>{a}<strong>{b}</strong>{c}</p>
            </div>
          </>
        );
      })()}

      {/* key planets, in plain words */}
      <h2 className={s.h2}>{L.karaka}</h2>
      <div className={`${s.console} ${s.kar}`}>
        {KAR.map((x, i) => (
          <div key={i} className={`${s.cell} ${s.kcell}`}>
            <span className={s.tag}>{L.kar[i][0]}</span>
            {"planet" in x
              ? <i className={s.kart}><Planet3D id={x.planet} size={44} /></i>
              : x.sign >= 0 ? <img className={s.kart} src={signArt(x.sign)} alt="" /> : null}
            <b>{"planet" in x ? PN[x.planet] : x.sign >= 0 ? S[x.sign] : ""}</b>
            <small>{L.kar[i][1]}</small>
          </div>
        ))}
      </div>

      {/* strength by sign */}
      {SAV.length === 12 && (
        <>
          <h2 className={s.h2}>{L.bysign}</h2>
          <div ref={eqRef} className={`${s.eq} ${eqUp ? s.eqUp : ""}`}>
            {SAV.map((v, i) => (
              <button
                key={i}
                className={`${s.bar} ${v === top ? s.barBest : ""} ${v < 25 ? s.barLow : ""} ${bar === i ? s.barSel : ""}`}
                onClick={() => { haptic(7); setBar(i); }}
                aria-label={S[i]}
              >
                <i style={{ "--h": `${Math.max(4, ((v - 15) / (top - 15)) * 100)}%` } as CSSProperties} />
                <span>{L.short[i]}</span>
              </button>
            ))}
          </div>
          <div className={s.eqRead}>
            {bar === null ? L.tapbar : (<><b>{S[bar]}</b> {SAV[bar]} {L.pts}<span>{L.st(SAV[bar])}</span></>)}
          </div>
        </>
      )}

      {/* special combinations */}
      {k.yogas.length > 0 && (
        <>
          <h2 className={s.h2}>{L.yogas}</h2>
          <div className={s.yogas}>{k.yogas.map((y) => <span key={y}>{yogaName(y, lang)}</span>)}</div>
        </>
      )}

      {/* checks */}
      <h2 className={s.h2}>{W.checks}</h2>
      <div className={s.fChecks}>
        {mangal !== null && (
          <div className={s.fCheck}>
            <p>{W.mars}: <em className={mangal ? s.fOn : s.fOff}>{mangal ? W.present : W.absent}</em></p>
            {why(true)}
          </div>
        )}
        {sade && (
          <div className={s.fCheck}>
            <p>{W.saturn}: <em className={sadeOn ? s.fOn : s.fOff}>{sadeText}</em></p>
            {why(true)}
          </div>
        )}
        <div className={s.fCheck}>
          <p>{W.serpent}: <em className={serpent ? s.fOn : s.fOff}>{serpent ? W.present : W.absent}</em></p>
        </div>
      </div>

      {/* lucky signs */}
      <h2 className={s.h2}>{W.lucky}</h2>
      <div className={s.fLucky}>
        <div className={s.fLk}><span>{W.colour}</span><b><i className={s.fSw} style={{ "--sw": lucky.swatch } as CSSProperties} />{luckyColour}</b></div>
        <div className={s.fLk}><span>{W.day}</span><b>{luckyDay}</b></div>
      </div>

      {/* the locked report */}
      {sell && (
        <>
          <h2 className={s.h2}>{W.inReport}</h2>
          <div className={s.fLocked}>
            {cards.map((c) => (
              <button key={c.t} className={s.fLock} onClick={toEnd}>
                <b>{c.t}</b><p>{c.p}</p><LockKey size={18} weight="bold" />
              </button>
            ))}
          </div>
        </>
      )}

      <div ref={endRef} className={s.fSlotEnd}>{slot}</div>
    </div>
  );
}
