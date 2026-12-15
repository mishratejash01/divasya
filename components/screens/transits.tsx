"use client";

// Transits (gochar). Built from the approved design preview
// (design-preview/transits.html + transit.js + transit.css): today's sky as a
// wheel with your Moon sign on top and the real planets in their signs, a
// plain-language reading of the tapped planet, and swipeable "What matters
// most" cards. Positions come from the real engine at /api/gochar; the dates a
// planet entered and leaves its sign are walked out with lib/astro-core.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CaretLeft, ShareNetwork } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import s from "../transits/transits.module.css";
import { Planet3D, type GrahaId } from "../kundli/planet3d";
import { GRAHA_IDS, PLANET, RASHIS_SA, SIGN, signArt, signIndexFrom, type Lang } from "../kundli/astro-text";
import { TT, effectOf, type Fx } from "../transits/transit-text";
import { entered, leaves, sadeSati } from "../transits/sky";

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
const frac = (a: Date | null, b: Date | null, now: Date) =>
  a && b ? Math.max(0.02, Math.min(0.98, (now.getTime() - a.getTime()) / (b.getTime() - a.getTime()))) : 0.5;

export function TransitsScreen() {
  const { back, profile, user, lang, haptic } = useApp();
  const W = TT[lang];
  const [moon, setMoon] = useState<number>(() => signIndexFrom(profile?.rashi));
  const [g, setG] = useState<Gochar | null>(null);
  const [err, setErr] = useState<"needProfile" | "needSignIn" | "failed" | null>(null);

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
        <TransitsBody g={g} moon={moon} onBack={back} haptic={haptic} lang={lang} />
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

function TransitsBody({ g, moon, onBack, haptic, lang }: { g: Gochar; moon: number; onBack: () => void; haptic: (p?: number | number[]) => void; lang: Lang }) {
  const W = TT[lang];
  const S = SIGN[lang];
  const PN = PLANET[lang];
  const now = useMemo(() => new Date(), []);

  // ---- today's planets, with the day each leaves its sign ----
  const P: Planet[] = useMemo(() => GRAHA_IDS.flatMap((id) => {
    const t = g.transits[id];
    const sign = t ? RASHIS_SA.indexOf(t.sign) : -1;
    if (!t || sign < 0) return [];
    return [{ id, sign, house: t.house, retro: t.retro, fx: effectOf(id, t.house), until: leaves(id, sign, now) }];
  }), [g, now]);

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
      </div>
    </>
  );
}
