"use client";

// Your Horoscope (Janma Kundli). Built from the signed-off design preview
// (design-preview/kundli.html + kundli.js + kundli.css, planets3d.js): a
// black-ink North Indian chart that flips between the Birth and Marriage
// charts, a planet dial driving a four-block console, the planet periods, the
// key planets, strength by sign, special combinations and the full report.
// Every value comes from the real engine at /api/kundli. "Would you like help
// understanding this?" reads the chart in plain words (/api/explain), and the
// full report is the PDF from /api/report/kundli (premium "kundli_report").

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, CaretLeft, CaretUp, ShareNetwork, Sparkle } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import s from "../kundli/kundli.module.css";
import { Planet3D, type GrahaId } from "../kundli/planet3d";
import { NorthChart, type ChartItem } from "../kundli/north-chart";
import { H, centroid, houseOf } from "../kundli/chart-geometry";
import { GRAHA_IDS, PLANET, PLANET_COLOR, RASHIS_SA, SIGN, signArt } from "../kundli/astro-text";
import { T, nakName, strengthName, yogaName, type KT } from "../kundli/kundli-text";
import { usePdfReport } from "../kundli/pdf-report";
import { ExplainThis } from "../explain-this";
import { PremiumGate } from "../premium-gate";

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

type Mode = "d1" | "d9";
// every chart has its own light rainbow colour; the peeking card wears the colour of the chart it opens
const CHART_TINT: Record<Mode, string> = { d1: "#ECE4FA", d9: "#FDE4E4" };
const isGraha = (x: string): x is GrahaId => (GRAHA_IDS as string[]).includes(x);
const yearOf = (iso: string) => { const d = new Date(iso); return d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12; };

export function KundliScreen() {
  const { back, profile, user, lang, haptic } = useApp();
  const L = T[lang] as KT;
  const [k, setK] = useState<KundliData | null>(null);
  const [err, setErr] = useState<string | null>(null);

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

  const share = useCallback(async () => {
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

  return (
    <div className={`${s.root} ${lang === "hi" ? s.hi : ""}`}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={L.back}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{L.title}</div>
        <button className={s.ic} onClick={share} aria-label={L.share} style={{ visibility: k ? "visible" : "hidden" }}>
          <ShareNetwork size={20} />
        </button>
      </div>
      {k ? (
        <KundliBody k={k} />
      ) : (
        <div className={s.scroll}>
          <p className={s.msg}>{errText ?? L.loading}</p>
        </div>
      )}
    </div>
  );
}

function KundliBody({ k }: { k: KundliData }) {
  const { lang, haptic, profile } = useApp();
  const L = T[lang] as KT;
  const S = SIGN[lang];
  const PN = PLANET[lang];

  // ---------- the real chart, shaped for the screen ----------
  const P = useMemo(() => GRAHA_IDS.flatMap((id) => {
    const pl = k.chart.placements.find((x) => x.id === id);
    const g = k.grahas[id];
    if (!pl || !g) return [];
    return [{ id, d1: pl.rasiSign, d9: pl.navamsaSign, retro: pl.retro, combust: g.combust, vargottama: g.vargottama, nak: g.nakshatra, dig: g.dignity, house: g.house }];
  }), [k]);
  const LAGNA: Record<Mode, number> = { d1: k.chart.lagnaIndex, d9: k.chart.navamsaLagnaIndex };
  const moonSign = k.grahas.moon?.signIndex ?? Math.max(0, RASHIS_SA.indexOf(k.moon.sign));

  const [mode, setMode] = useState<Mode>("d1");
  const [sel, setSel] = useState<GrahaId>("moon");
  const [flash, setFlash] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [coach, setCoach] = useState<"off" | "on" | "out">("off");

  const scrollRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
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

  // ---------- selection ----------
  const lock = useRef(false);
  const lastDial = useRef<string | null>(null);
  const pick = useCallback((id: GrahaId, fromChart: boolean) => {
    setSel(id);
    setFlash(null);
    if (fromChart) {
      const dial = dialRef.current;
      const d = dial?.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (dial && d) {
        lock.current = true; lastDial.current = id;
        dial.scrollTo({ left: d.offsetLeft - (dial.clientWidth - d.offsetWidth) / 2, behavior: "smooth" });
        window.setTimeout(() => { lock.current = false; }, 700);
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
    if (!dial || lock.current) return;
    const mid = dial.scrollLeft + dial.clientWidth / 2;
    let id: string | undefined, bd = 1e9;
    for (const d of Array.from(dial.querySelectorAll<HTMLElement>("[data-id]"))) {
      const dd = Math.abs(d.offsetLeft + d.offsetWidth / 2 - mid);
      if (dd < bd) { bd = dd; id = d.dataset.id; }
    }
    if (id && id !== lastDial.current && isGraha(id)) { lastDial.current = id; haptic(6); pick(id, false); }
  };

  // ---------- the chart flips like a card (tap the peeking card or swipe) ----------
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

  // ---------- planet periods ----------
  const DASHA = useMemo(() => k.mahadashas.slice(0, 9).filter((m) => isGraha(m.lord)).map((m) => ({
    id: m.lord as GrahaId, a: yearOf(m.from), b: yearOf(m.to), ya: m.from.slice(0, 4), yb: m.to.slice(0, 4), from: m.from, to: m.to,
  })), [k]);
  const NOW = yearOf(new Date().toISOString());
  const nowI = Math.max(0, DASHA.findIndex((d) => NOW >= d.a && NOW < d.b));
  const [curDasha, setCurDasha] = useState(nowI);
  const dRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = dRowRef.current;
    const nc = row?.querySelector<HTMLElement>(`[data-i="${nowI}"]`);
    if (row && nc) row.scrollLeft = nc.offsetLeft - 22;
  }, [nowI]);
  const D = DASHA[curDasha];
  const dDone = D ? Math.max(0, Math.min(1, (NOW - D.a) / (D.b - D.a))) : 0;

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

  // ---------- key planets (Jaimini karakas) ----------
  const arudha = RASHIS_SA.indexOf(k.arudhaLagna);
  const KAR: ({ planet: GrahaId } | { sign: number })[] = [
    ...(["AK", "AmK", "DK"] as const).map((r) => { const g = k.charaKarakas[r]; return isGraha(g) ? { planet: g } : { sign: -1 }; }),
    { sign: arudha },
  ];

  // ---------- full report: the PDF from the report engine ----------
  const pdf = usePdfReport(lang);
  const [report, setReport] = useState<"idle" | "busy" | "done">("idle");
  const birthplace = profile?.birthplace || "";
  const download = async () => {
    if (report === "busy" || !profile?.dob || !birthplace) return;
    haptic(10);
    setReport("busy");
    const started = Date.now();
    const ok = await pdf.download(
      "/api/report/kundli",
      { name: profile.name ?? "", dob: profile.dob, tob: profile.tob || null, place: birthplace },
      lang === "hi" ? "kundli-report.pdf" : "horoscope-report.pdf",
      L.report.title,
    );
    // the fill runs its two seconds even when the server is quicker
    const wait = ok ? Math.max(0, 2000 - (Date.now() - started)) : 0;
    window.setTimeout(() => {
      if (!ok) { setReport("idle"); return; }
      setReport("done");
      haptic([10, 40, 10]);
      window.setTimeout(() => setReport("idle"), 2600);
    }, wait);
  };
  const explain = useMemo(() => explainPayload(k), [k]);

  const mini = (m: Mode) => {
    const groups: Record<number, typeof P> = {};
    P.forEach((p) => (groups[houseOf(p[m], LAGNA[m])] ||= []).push(p));
    return Object.entries(groups).flatMap(([h, g]) => {
      const [cx, cy] = centroid(H[+h]);
      const side = [3, 5, 9, 11].includes(+h);
      return g.map((p, i) => {
        const o = (i - (g.length - 1) / 2) * 26;
        return <circle key={p.id} cx={side ? cx : cx + o} cy={side ? cy + o : cy} r={10} fill={PLANET_COLOR[p.id]} />;
      });
    });
  };

  const other: Mode = mode === "d1" ? "d9" : "d1";
  const desc = mode === "d1" ? L.desc.d1(S[LAGNA.d1]) + (k.approximate ? L.approx : "") : L.desc.d9();
  const flags = cur ? [cur.retro && L.retro, cur.combust && L.combust, cur.vargottama && L.vargottama].filter(Boolean) as string[] : [];
  const roll = (key: string | number, text: string) => <b key={key} className={s.roll}>{text}</b>;

  return (
    <div ref={scrollRef} className={s.scroll}>
      {/* identity */}
      <div className={s.id}>
        <div className={s.idCell}><span className={s.tag}>{L.lagna}</span><img className={s.art} src={signArt(LAGNA.d1)} alt="" /><b>{S[LAGNA.d1]}</b></div>
        <div className={s.idCell}><span className={s.tag}>{L.rashi}</span><img className={s.art} src={signArt(moonSign)} alt="" /><b>{S[moonSign]}</b></div>
        <div className={s.idCell}><span className={s.tag}>{L.nakshatra}</span><i className={`${s.art} ${s.nak}`}><Sparkle size={30} weight="duotone" /></i><b>{nakName(k.moon.nakshatra, lang)}</b></div>
      </div>

      {/* the instrument */}
      <div ref={wrapRef} className={`${s.chartwrap} ${coach === "on" ? s.coach : ""}`}>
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

      {/* planet dial */}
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

      {/* planet periods */}
      {D && (
        <>
          <h2 className={s.h2}>{L.maha}</h2>
          <div className={s.dsNow}>
            <Planet3D key={D.id} id={D.id} size={60} />
            <div>
              <div className={s.dsName}>{roll(`m${curDasha}${lang}`, PN[D.id])}</div>
              <div className={s.dsKw}>{L.kw[D.id].split("|").map((w) => <span key={w}>{w}</span>)}</div>
            </div>
          </div>
          <div className={s.dsProg}>
            <i style={{ background: PLANET_COLOR[D.id], width: `${(curDasha === nowI ? dDone : curDasha < nowI ? 1 : 0) * 100}%` }} />
          </div>
          <div className={s.dsYears}>
            <span>{D.ya}</span>
            <b>{curDasha === nowI ? L.left(Math.round(D.b - NOW)) : curDasha < nowI ? L.done : L.starts(Math.round(D.a - NOW))}</b>
            <span>{D.yb}</span>
          </div>
          <div ref={dRowRef} className={s.dsRow}>
            {DASHA.map((d, i) => (
              <button
                key={i}
                data-i={i}
                className={`${s.dsCard} ${i === curDasha ? s.dsSel : ""}`}
                onClick={() => { setCurDasha(i); haptic(8); }}
              >
                {i === nowI ? <span className={s.dsBadge}>{L.now}</span> : i === nowI + 1 ? <span className={`${s.dsBadge} ${s.dsBadgeNext}`}>{L.next}</span> : null}
                <Planet3D id={d.id} size={30} />
                <b>{PN[d.id]}</b>
                <small>{d.ya} {L.to} {d.yb}</small>
              </button>
            ))}
          </div>
        </>
      )}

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

      {/* full report */}
      <section className={`${s.rp} ${report === "busy" ? s.rpBusy : ""} ${report === "done" ? s.rpDone : ""}`}>
        <div className={s.minis} aria-hidden="true">
          <div className={s.mini}>
            <svg viewBox="-4 -4 308 308"><path d="M0 0H300V300H0ZM0 0L300 300M300 0L0 300M150 0L300 150L150 300L0 150Z" className={s.miniLn} />{mini("d1")}</svg>
            <span>{L.d1}</span>
          </div>
          <div className={s.mini}>
            <svg viewBox="-4 -4 308 308"><path d="M0 0H300V300H0ZM0 0L300 300M300 0L0 300M150 0L300 150L150 300L0 150Z" className={s.miniLn} />{mini("d9")}</svg>
            <span>{L.d9}</span>
          </div>
        </div>
        <b className={s.rpH}>{L.pdfT}</b>
        <PremiumGate product="kundli_report" compact>
          {birthplace ? (
            <>
              <button className={s.rpBtn} onClick={download} disabled={report === "busy"}>
                <i className={s.rpFill} />
                <span>{report === "busy" ? L.pdfBusy : report === "done" ? L.pdfDone : L.pdfB}</span>
                <em className={s.rpArrow}><ArrowDown size={16} weight="bold" /></em>
              </button>
              {pdf.link && (
                <a className={s.rpLink} href={pdf.link} target="_blank" rel="noopener noreferrer">
                  {lang === "hi" ? "आपकी रिपोर्ट तैयार है। खोलें" : "Your report is ready. Open it"}
                </a>
              )}
              {pdf.err && <p className={s.rpErr}>{pdf.err}</p>}
            </>
          ) : (
            <p className={s.rpErr}>
              {lang === "hi"
                ? "रिपोर्ट के लिए अपनी प्रोफ़ाइल में जन्म स्थान जोड़ें।"
                : "Add your place of birth in your profile to download the report."}
            </p>
          )}
        </PremiumGate>
      </section>
    </div>
  );
}
