"use client";

// Transits (gochar). Built from the approved design preview
// (design-preview/transits.html + transit.js + transit.css): today's sky as a
// wheel with your Moon sign on top and the real planets in their signs, a
// plain-language reading of the tapped planet, swipeable "What matters most"
// cards, and the planets sharing a sign. Positions come from the real engine
// at /api/gochar. When each planet leaves its sign, and which planets sit
// together when, come from the transit engine at /api/transits (Swiss
// Ephemeris, to the minute); the day a planet entered its sign, the Moon, and
// anything past the engine's one-year window are walked out on the phone with
// lib/astro-core.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CaretLeft, ShareNetwork } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import s from "../transits/transits.module.css";
import { Planet3D, type GrahaId } from "../kundli/planet3d";
import { GRAHA_IDS, PLANET, RASHIS_SA, SIGN, signArt, signIndexFrom, type Lang } from "../kundli/astro-text";
import { TT, effectOf, type Fx } from "../transits/transit-text";
import { entered, leaves, sadeSati } from "../transits/sky";
import type { TransitGrahaId, TransitWindow } from "@/lib/transits/index";

type Gochar = {
  moonSign: string;
  saturnHouse: number; jupiterHouse: number;
  sadeSati: { active: boolean; phase: "rising" | "peak" | "setting" | null };
  kantakaShani: boolean; ashtamaShani: boolean;
  transits: Record<string, { sign: string; house: number; retro: boolean }>;
};
type Planet = { id: GrahaId; sign: number; house: number; retro: boolean; fx: Fx; until: Date | null };
type Card = { id: GrahaId; tag: string; head: string; line: string; from: string; to: string; pos: number; fx: Fx };

const TINT: Record<GrahaId, string> = {
  sun: "#FDEBD3", moon: "#E6EEF8", mars: "#FBE1DC", mercury: "#E2F2E6", jupiter: "#FBE6D8",
  venus: "#FBE3EE", saturn: "#F6EDD6", rahu: "#E9E3FA", ketu: "#F3E6DA",
};
const locale = (lang: Lang) => (lang === "hi" ? "hi-IN" : "en-GB");
const monthYear = (d: Date, lang: Lang) => d.toLocaleDateString(locale(lang), { month: "long", year: "numeric" });

function untilText(d: Date | null, lang: Lang, now: Date): string | null {
  if (!d) return null;
  const U = TT[lang].until;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86400000);
  if (days <= 0) return U.today;
  if (days === 1) return U.tomorrow;
  if (days < 7) return U.day(d.toLocaleDateString(locale(lang), { weekday: "long" }));
  return U.month(monthYear(d, lang));
}
/* ---------------------------------------------------------------- planets together */

type Together = { a: TransitGrahaId; b: TransitGrahaId; sign: number; from: Date | null; to: Date | null; exact: Date | null };

const TOG = {
  en: {
    h: "Planets together",
    title: (a: string, b: string) => `${a} and ${b} together`,
    now: (sign: string, to: string | null) => (to ? `In ${sign}, until ${to}` : `In ${sign}, for now`),
    later: (sign: string, from: string, to: string | null) => (to ? `In ${sign}, from ${from} to ${to}` : `In ${sign}, from ${from}`),
    exact: (d: string) => `They meet exactly on ${d}.`,
    pair: {
      "jupiter-venus": "Two kind planets together: good for harmony, learning and celebrations.",
      "mars-saturn": "Drive meets restraint. Be patient, and take care with machines and tempers.",
      "jupiter-rahu": "Choose advisers carefully and stay close to your values.",
      "rahu-sun": "Stay humble, and keep your reputation and health in good order.",
      "ketu-sun": "A quiet, inward time, better for reflection than for show.",
      "saturn-sun": "Authority and discipline meet. Steady, honest work is the way through.",
      "mars-sun": "Plenty of energy and courage. Point it at good work.",
      "mars-venus": "Warmth and passion run high. Kindness keeps it sweet.",
      "jupiter-sun": "Good counsel, faith and dignity are favoured.",
      "mercury-venus": "Graceful words, art and pleasant dealings.",
      "jupiter-saturn": "Wisdom meets patience. Good for long term plans.",
    } as Record<string, string>,
    general: "When planets share a sign their themes blend, and that part of life gets busy for a while.",
  },
  hi: {
    h: "साथ चलते ग्रह",
    title: (a: string, b: string) => `${a} और ${b} साथ`,
    now: (sign: string, to: string | null) => (to ? `${sign} में, ${to} तक` : `${sign} में, अभी`),
    later: (sign: string, from: string, to: string | null) => (to ? `${sign} में, ${from} से ${to} तक` : `${sign} में, ${from} से`),
    exact: (d: string) => `${d} को दोनों ठीक एक साथ होंगे।`,
    pair: {
      "jupiter-venus": "दो शुभ ग्रह साथ: मेल-जोल, पढ़ाई और उत्सवों के लिए अच्छा।",
      "mars-saturn": "जोश और संयम का मेल। धैर्य रखें, मशीनों और गुस्से से सावधान रहें।",
      "jupiter-rahu": "सलाहकार सोच-समझकर चुनें और अपने मूल्यों पर टिके रहें।",
      "rahu-sun": "विनम्र रहें, मान-सम्मान और सेहत का ध्यान रखें।",
      "ketu-sun": "शांत, भीतर देखने का समय, दिखावे से अधिक चिंतन के लिए।",
      "saturn-sun": "अधिकार और अनुशासन का मेल। लगन और ईमानदारी से काम करें।",
      "mars-sun": "भरपूर ऊर्जा और साहस। इसे अच्छे काम में लगाएँ।",
      "mars-venus": "प्रेम और जोश बढ़ता है। कोमलता इसे मधुर रखती है।",
      "jupiter-sun": "अच्छी सलाह, आस्था और गरिमा के लिए अनुकूल।",
      "mercury-venus": "मधुर वाणी, कला और अच्छे व्यवहार का समय।",
      "jupiter-saturn": "ज्ञान और धैर्य का मेल। लंबी योजनाओं के लिए अच्छा।",
    } as Record<string, string>,
    general: "जब ग्रह एक राशि में साथ होते हैं तो उनके असर मिल जाते हैं, और जीवन का वह भाग कुछ समय व्यस्त रहता है।",
  },
};
const pairKey = (a: TransitGrahaId, b: TransitGrahaId) => [a, b].sort().join("-");
// Mercury never strays far from the Sun, so the two are nearly always together: not news.
const SKIP_PAIRS = new Set(["mercury-sun", "ketu-rahu"]);

/** Every stretch in the window when two planets share a sign, from the engine's ingresses. */
function togetherSpans(w: TransitWindow): Together[] {
  const signs = { ...w.start.signs };
  const ids = Object.keys(signs) as TransitGrahaId[];
  const open = new Map<string, Together>();
  const out: Together[] = [];
  const openPair = (a: TransitGrahaId, b: TransitGrahaId, from: Date | null) => {
    const k = pairKey(a, b);
    if (SKIP_PAIRS.has(k) || open.has(k)) return;
    open.set(k, { a, b, sign: signs[a], from, to: null, exact: null });
  };
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    if (signs[ids[i]] === signs[ids[j]]) openPair(ids[i], ids[j], null);
  }
  for (const e of w.events) {
    if (e.kind === "yuti-exact") {
      const t = open.get(pairKey(e.grahas[0], e.grahas[1]));
      if (t && !t.exact) t.exact = new Date(e.at);
      continue;
    }
    if (e.kind !== "ingress") continue;
    const at = new Date(e.at);
    for (const [k, t] of open) {
      if (t.a === e.graha || t.b === e.graha) { t.to = at; out.push(t); open.delete(k); }
    }
    signs[e.graha] = e.toSign;
    for (const o of ids) if (o !== e.graha && signs[o] === e.toSign) openPair(e.graha, o, at);
  }
  out.push(...open.values());
  return out;
}

const frac = (a: Date | null, b: Date | null, now: Date) =>
  a && b ? Math.max(0.02, Math.min(0.98, (now.getTime() - a.getTime()) / (b.getTime() - a.getTime()))) : 0.5;

export function TransitsScreen() {
  const { back, profile, user, lang, haptic } = useApp();
  const W = TT[lang];
  const [moon, setMoon] = useState<number>(() => signIndexFrom(profile?.rashi));
  const [g, setG] = useState<Gochar | null>(null);
  const [err, setErr] = useState<"needProfile" | "needSignIn" | "failed" | null>(null);
  const [win, setWin] = useState<TransitWindow | null>(null);

  // the year ahead from the transit engine: exact sign changes and meetings
  useEffect(() => {
    let alive = true;
    fetch("/api/transits?days=365").then((r) => r.json()).then((d) => {
      if (alive && Array.isArray(d?.events) && d?.start?.signs) setWin(d as TransitWindow);
    }).catch(() => { /* the phone's own walk stands in */ });
    return () => { alive = false; };
  }, []);

  // the natal Moon sign: from the profile, else cast from the birth details
  useEffect(() => {
    const fromProfile = signIndexFrom(profile?.rashi);
    if (fromProfile >= 0) { setMoon(fromProfile); return; }
    if (!profile?.dob) { setErr(user ? "needProfile" : "needSignIn"); return; }
    const q = new URLSearchParams({ dob: profile.dob });
    if (profile.tob) q.set("tob", profile.tob);
    if (profile.birthplace) q.set("place", profile.birthplace);
    let alive = true;
    fetch(`/api/kundli?${q}`).then((r) => r.json()).then((k) => {
      if (!alive) return;
      const i = typeof k?.grahas?.moon?.signIndex === "number" ? k.grahas.moon.signIndex : RASHIS_SA.indexOf(k?.moon?.sign);
      if (i >= 0) setMoon(i); else setErr("failed");
    }).catch(() => { if (alive) setErr("failed"); });
    return () => { alive = false; };
  }, [profile?.rashi, profile?.dob, profile?.tob, profile?.birthplace, user]);

  useEffect(() => {
    if (moon < 0) return;
    let alive = true;
    setErr(null);
    fetch(`/api/gochar?moon=${moon}`).then((r) => r.json()).then((d) => {
      if (!alive) return;
      if (d?.transits) setG(d); else setErr("failed");
    }).catch(() => { if (alive) setErr("failed"); });
    return () => { alive = false; };
  }, [moon]);

  const errText = err ? W[err] : null;

  return (
    <div className={`${s.root} ${lang === "hi" ? s.hi : ""}`}>
      {g && moon >= 0 ? (
        <TransitsBody g={g} win={win} moon={moon} onBack={back} haptic={haptic} lang={lang} />
      ) : (
        <>
          <div className={s.head}>
            <button className={s.ic} onClick={back} aria-label={W.back}><CaretLeft size={20} weight="bold" /></button>
            <div className={s.title}>{W.title}</div>
            <span className={s.ic} />
          </div>
          <div className={s.scroll}><p className={s.msg}>{errText ?? W.loading}</p></div>
        </>
      )}
    </div>
  );
}

function TransitsBody({ g, win, moon, onBack, haptic, lang }: { g: Gochar; win: TransitWindow | null; moon: number; onBack: () => void; haptic: (p?: number | number[]) => void; lang: Lang }) {
  const W = TT[lang];
  const S = SIGN[lang];
  const PN = PLANET[lang];
  const now = useMemo(() => new Date(), []);

  // ---- today's planets, with the day each leaves its sign ----
  // The engine's next ingress when it agrees on today's sign; else the phone's walk.
  const P: Planet[] = useMemo(() => GRAHA_IDS.flatMap((id) => {
    const t = g.transits[id];
    const sign = t ? RASHIS_SA.indexOf(t.sign) : -1;
    if (!t || sign < 0) return [];
    let until: Date | null = null;
    if (win && id !== "moon" && win.start.signs[id as TransitGrahaId] === sign) {
      const next = win.events.find((e) => e.kind === "ingress" && e.graha === id);
      if (next) until = new Date(next.at);
    }
    return [{ id, sign, house: t.house, retro: t.retro, fx: effectOf(id, t.house), until: until ?? leaves(id, sign, now) }];
  }), [g, win, now]);

  // ---- planets sharing a sign: now, and those that meet in the next three months ----
  const together = useMemo(() => {
    if (!win) return [];
    const soon = now.getTime() + 90 * 86400000;
    return togetherSpans(win)
      .filter((t) => (t.from == null || t.from.getTime() <= soon) && (t.to == null || t.to.getTime() > now.getTime()))
      .sort((x, y) => (x.from?.getTime() ?? 0) - (y.from?.getTime() ?? 0))
      .slice(0, 6);
  }, [win, now]);
  const dayMonth = (d: Date) => d.toLocaleDateString(locale(lang), { day: "numeric", month: "long" });
  const TG = TOG[lang];

  // ---- what matters most ----
  const cards: Card[] = useMemo(() => {
    const out: Card[] = [];
    const sat = P.find((p) => p.id === "saturn");
    if (sat) {
      const ss = sadeSati(moon, now);
      if (g.sadeSati.active && g.sadeSati.phase) {
        out.push({
          id: "saturn", tag: W.sade.tag, head: W.sade.on, line: W.sade.onLine[g.sadeSati.phase],
          from: ss.start ? String(ss.start.getFullYear()) : W.today, to: ss.end ? String(ss.end.getFullYear()) : "",
          pos: frac(ss.start, ss.end, now), fx: g.sadeSati.phase === "setting" ? "mixed" : "careful",
        });
      } else if (g.ashtamaShani || g.kantakaShani) {
        const a = entered("saturn", sat.sign, now);
        out.push({
          id: "saturn", tag: PN.saturn, head: g.ashtamaShani ? W.sade.eighth : W.sade.fourth, line: g.ashtamaShani ? W.sade.eighthLine : W.sade.fourthLine,
          from: a ? monthYear(a, lang) : W.today, to: sat.until ? monthYear(sat.until, lang) : "", pos: frac(a, sat.until, now), fx: "careful",
        });
      } else {
        const y = ss.next ? String(ss.next.getFullYear()) : null;
        out.push({
          id: "saturn", tag: W.sade.tag, head: W.sade.off, line: y ? W.sade.offLine(y) : W.sade.offLineNone,
          from: W.today, to: y ?? "", pos: 0.04, fx: "good",
        });
      }
    }
    const jup = P.find((p) => p.id === "jupiter");
    if (jup) {
      const good = jup.fx === "good";
      const area = W.areaShort[jup.house];
      const a = entered("jupiter", jup.sign, now);
      out.push({
        id: "jupiter", tag: PN.jupiter, head: good ? W.jup.good(area) : W.jup.slow(area), line: W.jup.line(W.area[jup.house], good),
        from: a ? monthYear(a, lang) : W.today, to: jup.until ? monthYear(jup.until, lang) : "", pos: frac(a, jup.until, now), fx: jup.fx,
      });
    }
    const rahu = P.find((p) => p.id === "rahu");
    if (rahu) {
      const good = rahu.fx === "good";
      const area = W.areaShort[rahu.house];
      const a = entered("rahu", rahu.sign, now);
      out.push({
        id: "rahu", tag: PN.rahu, head: good ? W.node.good(area) : W.node.test(area),
        line: W.node.line(W.area[rahu.house], good, untilText(rahu.until, lang, now) ?? ""),
        from: a ? monthYear(a, lang) : W.today, to: rahu.until ? monthYear(rahu.until, lang) : "", pos: frac(a, rahu.until, now), fx: rahu.fx,
      });
    }
    return out;
  }, [P, g, moon, now, lang, W, PN]);

  // ---- the chosen planet ----
  const [sel, setSel] = useState<GrahaId>("jupiter");
  const [swapKey, setSwapKey] = useState(0);
  const cur = P.find((p) => p.id === sel) ?? P[0];
  const pick = (id: GrahaId) => { setSel(id); setSwapKey((n) => n + 1); haptic(8); };

  // ---- the wheel: your Moon sign at the top, signs going clockwise ----
  const ang = (sign: number) => (((sign - moon) * 30 - 90) * Math.PI) / 180;
  const at = (r: number, a: number): [number, number] => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  const wp = (r: number, a: number) => at(r, a).map((v) => v.toFixed(2)).join(" ");
  const w0 = ang(moon) - Math.PI / 12, w1 = ang(moon) + Math.PI / 12;
  const bySign: Record<number, Planet[]> = {};
  P.forEach((p) => (bySign[p.sign] ||= []).push(p));
  const R = [22.5, 31.5, 27, 27, 22.5, 31.5, 27, 27, 27], A = [0, 0, 0.3, -0.3, 0.42, 0.42, -0.6, 0.6, 0];

  const [dot, setDot] = useState(0);
  const bigRef = useRef<HTMLDivElement>(null);
  const onBig = () => {
    const el = bigRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    setDot(Math.max(0, Math.min(cards.length - 1, Math.round(el.scrollLeft / (first.offsetWidth + 12)))));
  };

  const share = async () => {
    if (!cur) return;
    haptic(8);
    const text = W.shareText(PN[cur.id], S[cur.sign], W.fx[cur.fx]);
    try {
      if (navigator.share) await navigator.share({ title: W.title, text });
      else await navigator.clipboard?.writeText(text);
    } catch { /* closed the sheet */ }
  };

  const [pre, area, post] = cur ? W.sentence(PN[cur.id], S[cur.sign], W.area[cur.house]) : ["", "", ""];

  return (
    <>
      <div className={s.head}>
        <button className={s.ic} onClick={onBack} aria-label={W.back}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{W.title}</div>
        <button className={s.ic} onClick={share} aria-label={W.share}><ShareNetwork size={20} /></button>
      </div>
      <div className={s.scroll}>
        {/* the sky wheel */}
        <div className={s.wheel}>
          <svg viewBox="0 0 100 100" className={s.rings}>
            <path className={s.you} d={`M${wp(17, w0)} L${wp(47, w0)} A47 47 0 0 1 ${wp(47, w1)} L${wp(17, w1)} A17 17 0 0 0 ${wp(17, w0)}Z`} />
            <circle cx="50" cy="50" r="47" className={s.ln} />
            <circle cx="50" cy="50" r="36" className={`${s.ln} ${s.thin}`} />
            <circle cx="50" cy="50" r="17" className={s.ln} />
            {Array.from({ length: 12 }, (_, i) => {
              const a = ang(i) + Math.PI / 12;
              const [x1, y1] = at(36, a), [x2, y2] = at(47, a);
              return <line key={i} x1={x1.toFixed(2)} y1={y1.toFixed(2)} x2={x2.toFixed(2)} y2={y2.toFixed(2)} className={`${s.ln} ${s.thin}`} />;
            })}
          </svg>
          <div className={s.centre}>
            <img src={signArt(moon)} alt="" />
            <span>{W.moonSign}</span>
            <b>{S[moon]}</b>
          </div>
          {Array.from({ length: 12 }, (_, i) => {
            const [x, y] = at(41.5, ang(i));
            return <img key={i} className={`${s.sign} ${i === moon ? s.signYou : ""}`} src={signArt(i)} alt={S[i]} style={{ left: `${x}%`, top: `${y}%` }} />;
          })}
          {P.map((p, k) => {
            const grp = bySign[p.sign], n = grp.length, j = grp.indexOf(p);
            const r = n === 1 ? 27 : R[j % R.length];
            const [x, y] = at(r, ang(p.sign) + (n > 1 ? A[j % A.length] : 0));
            return (
              <button
                key={p.id}
                className={`${s.pl} ${sel === p.id ? s.plOn : ""}`}
                style={{ left: `${x}%`, top: `${y}%`, "--d": `${k * 70}ms` } as CSSProperties}
                onClick={() => pick(p.id)}
                aria-label={PN[p.id]}
              >
                <Planet3D id={p.id} size={24} />
              </button>
            );
          })}
        </div>
        <p className={s.hint}>{W.hint}</p>

        {/* the chosen planet */}
        {cur && (
          <section key={swapKey} className={`${s.pick} ${swapKey ? s.swap : ""}`}>
            <div className={s.pickHead}>
              <Planet3D key={cur.id} id={cur.id} size={56} />
              <div>
                <b className={s.pickName}>{PN[cur.id]}{cur.retro && <em>{W.backwards}</em>}</b>
                <span className={s.where}>{W.where(S[cur.sign], untilText(cur.until, lang, now))}</span>
              </div>
            </div>
            <span className={`${s.effect} ${cur.fx !== "good" ? s[cur.fx] : ""}`}><i />{W.fx[cur.fx]}</span>
            <p className={s.desc}>{pre}<b>{area}</b>{post}{W.line[cur.house]?.[cur.fx]}</p>
          </section>
        )}

        {/* what matters most */}
        {cards.length > 0 && (
          <>
            <h3 className={s.h}>{W.matters}</h3>
            <div ref={bigRef} className={s.big} onScroll={onBig}>
              {cards.map((c) => (
                <article key={c.id + c.tag} className={s.card} style={{ background: TINT[c.id] }}>
                  <div className={s.sky}><span className={s.float}><Planet3D id={c.id} size={132} /></span></div>
                  <span className={s.lbl}>{c.tag}</span>
                  <b className={s.cardHead}>{c.head}</b>
                  <p className={s.cardLine}>{c.line}</p>
                  <div className={s.foot}>
                    <div className={s.span}>
                      <span>{c.from}</span>
                      <i style={{ "--p": c.pos } as CSSProperties} />
                      <span>{c.to}</span>
                    </div>
                    <span className={`${s.effect} ${c.fx !== "good" ? s[c.fx] : ""}`}><i />{W.fx[c.fx]}</span>
                  </div>
                </article>
              ))}
            </div>
            <div className={s.dots}>{cards.map((c, i) => <i key={c.id} className={i === dot ? s.dotOn : ""} />)}</div>
          </>
        )}

        {/* planets together */}
        {together.length > 0 && (
          <>
            <h3 className={s.h}>{TG.h}</h3>
            <div className={s.tog}>
              {together.map((t) => (
                <div key={`${pairKey(t.a, t.b)}-${t.from?.getTime() ?? 0}`} className={s.togRow}>
                  <div className={s.togIcons}>
                    <Planet3D id={t.a} size={30} />
                    <Planet3D id={t.b} size={30} />
                  </div>
                  <div className={s.togText}>
                    <b>{TG.title(PN[t.a], PN[t.b])}</b>
                    <span>
                      {t.from == null || t.from.getTime() <= now.getTime()
                        ? TG.now(S[t.sign], t.to ? dayMonth(t.to) : null)
                        : TG.later(S[t.sign], dayMonth(t.from), t.to ? dayMonth(t.to) : null)}
                    </span>
                    <p>{TG.pair[pairKey(t.a, t.b)] ?? TG.general}{t.exact && t.exact.getTime() > now.getTime() ? ` ${TG.exact(dayMonth(t.exact))}` : ""}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
