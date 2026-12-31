"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CaretLeft, ShareNetwork } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import {
  AVOID, BLESSED, RITU, STAR, WEEKDAY, YOGA,
  ayanaWord, chogWord, dayLabel, fmtMin, fmtT, karanaWord, masaWord, resolvePlace,
  tithiShort, toMin, useDayPanchang, useNowMinutes, vratWord, type Lang,
} from "../panchang/core";
import { MoonPhase, ageFromTithi } from "../panchang/moon";
import { canonicalJson, richParagraphs } from "@/lib/explain";
import { langInfo } from "@/lib/i18n/langs";
import s from "./panchang.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Part = { name: string; good: boolean; a: number; b: number; night: boolean; active: boolean };

// the half arc: rise on the left, set on the right
const CX = 160, CY = 170, R = 128;
const P = (t: number) => { const a = Math.PI * (1 - t); return [CX + R * Math.cos(a), CY - R * Math.sin(a)]; };
const seg = (t0: number, t1: number) => {
  const [x1, y1] = P(t0), [x2, y2] = P(t1);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
};

const T = {
  en: {
    title: "Today's Panchang", head: "Today's Panchang", day: "Day", night: "Night",
    now: "Now", today: "Today", tonight: "Tonight", good: "A good time", wait: "Better to wait", until: "until",
    sunrise: "Sunrise", sunset: "Sunset", todayH: "Today", blessH: "Blessed times", avoidH: "Better to avoid",
    smH: "Sun and Moon", yearH: "This year and season",
    part: "Part", todayCol: "Today", untilCol: "Until", time: "Time", from: "From", to: "To", rise: "Rise", set: "Set",
    lunar: "Lunar day", star: "Star", quality: "Day's quality", weekday: "Weekday", half: "Half-day", fast: "Fast today",
    sun: "Sun", moon: "Moon", month: "Hindu month", season: "Season", year: "Hindu year", shaka: "National calendar year", path: "Sun's path",
    waiting: "Working out today's panchang",
    plainH: "In plain words", explain: "Explain today's panchang", writing: "Writing a simple explanation",
    failed: "The explanation could not be prepared just now.", retry: "Try again", less: "Show less", more: "Show the explanation",
  },
  hi: {
    title: "आज का पंचांग", head: "आज का पंचांग", day: "दिन", night: "रात",
    now: "अभी", today: "आज", tonight: "आज रात", good: "शुभ समय", wait: "रुकना अच्छा", until: "तक",
    sunrise: "सूर्योदय", sunset: "सूर्यास्त", todayH: "आज", blessH: "शुभ मुहूर्त", avoidH: "इनसे बचें",
    smH: "सूर्य और चंद्र", yearH: "वर्ष और ऋतु",
    part: "अंग", todayCol: "आज", untilCol: "कब तक", time: "समय", from: "से", to: "तक", rise: "उदय", set: "अस्त",
    lunar: "तिथि", star: "नक्षत्र", quality: "योग", weekday: "वार", half: "करण", fast: "आज का व्रत",
    sun: "सूर्य", moon: "चंद्र", month: "हिन्दू मास", season: "ऋतु", year: "विक्रम संवत", shaka: "शक संवत", path: "अयन",
    waiting: "आज का पंचांग तैयार हो रहा है",
    plainH: "सरल शब्दों में", explain: "आज का पंचांग समझाइए", writing: "सरल व्याख्या लिखी जा रही है",
    failed: "व्याख्या अभी तैयार नहीं हो सकी।", retry: "फिर से कोशिश करें", less: "कम दिखाएँ", more: "व्याख्या दिखाएँ",
  },
} as const;

// Explanations already fetched this session, by day, place and language.
const explained = new Map<string, string>();
// Days the person asked to have explained (any language): after a language
// switch the explanation is fetched again in the new language on its own.
const askedDays = new Set<string>();

/**
 * "In plain words": on a tap, /api/explain writes a short, simple reading of
 * today's panchang in the person's own language, every term explained.
 */
function PlainWords({ payload, t }: { payload: Record<string, unknown>; t: (typeof T)["en" | "hi"] }) {
  const { uiLang, haptic } = useApp();
  // a new day, place or language is a new question
  const base = canonicalJson(payload);
  const sig = `panchang\n${uiLang}\n${base}`;
  const [st, setSt] = useState<{ sig: string; status: "loading" | "done" | "error"; text?: string } | null>(null);
  const [open, setOpen] = useState(true);
  const cached = explained.get(sig);
  const cur = st?.sig === sig ? st : cached ? { sig, status: "done" as const, text: cached } : null;

  async function ask(auto = false) {
    if (!auto) haptic(6);
    askedDays.add(base);
    setOpen(true);
    setSt({ sig, status: "loading" });
    try {
      const r = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "panchang", payload, lang: uiLang }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || typeof d?.text !== "string") throw new Error("unavailable");
      explained.set(sig, d.text);
      setSt((x) => (x?.sig === sig ? { sig, status: "done", text: d.text } : x));
    } catch {
      setSt((x) => (x?.sig === sig ? { sig, status: "error" } : x));
    }
  }

  // a new language for a day already explained: explain it again, in that language
  useEffect(() => {
    if (!explained.has(sig) && askedDays.has(base) && st?.sig !== sig) void ask(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return (
    <section className={s.plain} aria-live="polite">
      <h3 className={s.h}>{t.plainH}</h3>
      {!cur && <button className={s.ask} onClick={() => ask()}>{t.explain}</button>}
      {cur?.status === "loading" && (
        <div className={s.plainSkel} aria-label={t.writing}>
          {[100, 92, 96, 64].map((w, i) => <i key={i} className="shimmer" style={{ width: `${w}%` }} />)}
        </div>
      )}
      {cur?.status === "error" && (
        <>
          <p className={s.plainText}>{t.failed}</p>
          <button className={s.ask} onClick={() => ask()}>{t.retry}</button>
        </>
      )}
      {cur?.status === "done" && cur.text && (
        <>
          {open && (
            <div className={s.plainText} translate="no" lang={langInfo(uiLang).bcp47}>
              {richParagraphs(cur.text).map((para, i) => (
                <p key={i}>{para.map((part, j) => (part.bold ? <b key={j}>{part.text}</b> : <span key={j}>{part.text}</span>))}</p>
              ))}
            </div>
          )}
          <button className={s.toggle} onClick={() => { haptic(4); setOpen((o) => !o); }} aria-expanded={open}>
            {open ? t.less : t.more}
          </button>
        </>
      )}
    </section>
  );
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function PanchangScreen() {
  const { back, haptic, profile, lang } = useApp();
  const L: Lang = lang === "hi" ? "hi" : "en";
  const t = T[L];
  const place = useMemo(() => resolvePlace(profile?.current_location), [profile?.current_location]);
  const p = useDayPanchang(place, null, `today-${todayKey()}`, true);
  const now = useNowMinutes(place.tz);
  const [modeChoice, setModeChoice] = useState<"day" | "night" | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  const rise = toMin(p?.sun.rise), set = toMin(p?.sun.set);

  // the sixteen periods: eight by day, eight by night; an avoid time covers
  // one day period exactly, and that period is not good whatever its name
  const parts: Part[] = useMemo(() => {
    if (!p) return [];
    const list = p.choghadiya.map((c) => {
      let a = toMin(c.from), b = toMin(c.to);
      if (c.night) { if (a < set - 1) a += 1440; if (b <= a) b += 1440; }
      return { name: chogWord(c.name, L), good: c.good, a, b, night: c.night, active: c.active };
    });
    for (const av of AVOID) {
      const k = p.kaals.find((x) => x.code === av.code);
      if (!k) continue;
      const ka = toMin(k.from);
      const hit = list.find((x) => !x.night && Math.abs(x.a - ka) <= 2);
      if (hit) { hit.good = false; hit.name = L === "hi" ? av.hi : av.en; }
    }
    return list;
  }, [p, L, set]);

  const cur = parts.findIndex((x) => x.active);
  const autoMode: "day" | "night" = cur >= 0 && parts[cur].night ? "night" : "day";
  const mode = modeChoice ?? autoMode;
  const first = mode === "day" ? 0 : 8;
  const list = parts.slice(first, first + 8);
  const live = cur >= first && cur < first + 8;
  const focus = picked ?? (live ? cur : first);
  const fp = parts[focus];
  const focusLive = focus === cur;

  const setMode = (m: "day" | "night") => {
    if (m === mode) return;
    haptic(8);
    setModeChoice(m);
    setPicked(null);
  };

  async function share() {
    if (!p) return;
    haptic(8);
    const shadow = p.kaals.find((k) => k.code === "rahu_kaal");
    const lines = L === "hi"
      ? [`${t.title}, ${dayLabel(new Date(), "hi")}`, place.nameHi, `${t.lunar}: ${tithiShort(p.tithi.num, "hi")}`, `${t.star}: ${STAR.hi[p.nakshatra.index] ?? ""}`,
        `${t.quality}: ${YOGA.hi[p.yoga.index] ?? ""}`,
        `${t.sunrise}: ${fmtT(p.sun.rise, "hi")}, ${t.sunset}: ${fmtT(p.sun.set, "hi")}`,
        shadow ? `${AVOID[0].hi}: ${fmtT(shadow.from, "hi")} से ${fmtT(shadow.to, "hi")} तक` : ""]
      : [`${t.title}, ${dayLabel(new Date(), "en")}`, place.name, `${t.lunar}: ${tithiShort(p.tithi.num, "en")}`, `${t.star}: ${STAR.en[p.nakshatra.index] ?? ""}`,
        `${t.quality}: ${YOGA.en[p.yoga.index] ?? ""}`,
        `${t.sunrise}: ${fmtT(p.sun.rise, "en")}, ${t.sunset}: ${fmtT(p.sun.set, "en")}`,
        shadow ? `${AVOID[0].en}: ${fmtT(shadow.from, "en")} to ${fmtT(shadow.to, "en")}` : ""];
    const text = lines.filter(Boolean).join("\n");
    try {
      if (navigator.share) { await navigator.share({ title: t.title, text }); return; }
    } catch { return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  const today = new Date();
  const weekdayIdx = p ? Math.max(0, WEEKDAY.en.indexOf(p.vaara.name_en)) : today.getDay();
  const vrat = p ? vratWord(p.home.vrat, L) : null;

  // the arc
  let arc: ReactNode = null;
  if (list.length === 8) {
    const a0 = list[0].a, a1 = list[7].b, span = a1 - a0, g = 0.012;
    const nowM = mode === "night" && now < rise ? now + 1440 : now;
    const [bx, by] = P(Math.min(1, Math.max(0, (nowM - a0) / span)));
    arc = (
      <svg viewBox="0 0 320 190" className={picked !== null ? s.picked : undefined}>
        {list.map((x, k) => {
          const i = first + k;
          return (
            <path
              key={i}
              d={seg((x.a - a0) / span + g, (x.b - a0) / span - g)}
              className={cx(s.piece, x.good ? s.good : s.bad, mode === "night" && s.night, i === focus && s.pieceOn)}
              onClick={() => { haptic(8); setPicked(i); }}
            />
          );
        })}
        {live && (mode === "day"
          ? <image href="/planets/sun.webp" x={(bx - 17).toFixed(1)} y={(by - 17).toFixed(1)} width="34" height="34" className={s.sunBody} />
          : <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r="14" className={s.moonBody} />)}
      </svg>
    );
  }

  const five: [string, ReactNode, string, boolean?][] = p ? [
    [t.lunar, tithiShort(p.tithi.num, L), fmtT(p.tithi.endsAt, L)],
    [t.star, STAR[L][p.nakshatra.index] ?? p.nakshatra.name, fmtT(p.nakshatra.endsAt, L)],
    [t.quality, YOGA[L][p.yoga.index] ?? "", fmtT(p.yoga.endsAt, L)],
    [t.weekday, WEEKDAY[L][weekdayIdx], ""],
    [t.half, karanaWord(p.karana.name, !!p.karana.isVishti, L), fmtT(p.karana.endsAt, L), !!p.karana.isVishti],
  ] : [];
  if (vrat) five.push([t.fast, vrat, ""]);

  // Only the day's fixed values, so the live refresh keeps the same explanation.
  const rahu = p?.kaals.find((k) => k.code === "rahu_kaal");
  const explainPayload: Record<string, unknown> | null = p ? {
    date: p.home.dateLabel,
    place: place.name,
    vaara: p.vaara.name_en,
    tithi: { name: p.tithi.name, paksha: p.tithi.paksha, endsAt: p.tithi.endsAt },
    nakshatra: { name: p.nakshatra.name, endsAt: p.nakshatra.endsAt },
    yoga: { name: p.yoga.name },
    karana: { name: p.karana.name },
    sunrise: p.sun.rise,
    sunset: p.sun.set,
    rahuKaal: rahu ? `${rahu.from} to ${rahu.to}` : null,
    masa: `${p.masa.amanta}${p.masa.isAdhika ? " (Adhika)" : ""}`,
  } : null;

  const blessed = p
    ? p.muhurtas.filter((m) => BLESSED[m.code])
      .map((m) => ({ name: BLESSED[m.code][L], a: toMin(m.from), b: toMin(m.to) }))
      .sort((x, y) => x.a - y.a)
    : [];
  const avoid = p
    ? AVOID.map((av) => { const k = p.kaals.find((x) => x.code === av.code); return k ? { name: L === "hi" ? av.hi : av.en, a: toMin(k.from), b: toMin(k.to) } : null; })
      .filter((x): x is { name: string; a: number; b: number } => !!x)
      .sort((x, y) => x.a - y.a)
    : [];

  const timeTable = (rows: { name: string; a: number; b: number }[], dot: string) => (
    <table className={s.tab}>
      <thead><tr><th>{t.time}</th><th>{t.from}</th><th>{t.to}</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}><td><i className={cx(s.dot, dot)} /><b>{r.name}</b></td><td>{fmtMin(r.a, L)}</td><td>{fmtMin(r.b, L)}</td></tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className={s.page}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={L === "hi" ? "वापस" : "Back"}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{t.title}</div>
        <button className={s.ic} onClick={share} aria-label={L === "hi" ? "साझा करें" : "Share"}><ShareNetwork size={20} /></button>
      </div>

      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        <div className={s.scrollTop}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/panchang/farmaan-top.webp" alt="" />
          <div className={s.date}>
            <span>{t.head}</span>
            <b>{dayLabel(today, L)}</b>
            <em>{L === "hi" ? place.nameHi : place.name}</em>
          </div>
        </div>

        <div className={s.paper}>
          {!p ? (
            <div className={s.waiting}>{t.waiting}</div>
          ) : (
            <>
              <div className={s.seg}>
                <i className={cx(s.thumb, mode === "night" && s.thumbNight)} />
                <button className={mode === "day" ? s.on : undefined} onClick={() => setMode("day")}>{t.day}</button>
                <button className={mode === "night" ? s.on : undefined} onClick={() => setMode("night")}>{t.night}</button>
              </div>

              <div className={s.arcWrap}>
                {arc}
                {fp && (
                  <div className={s.centre} key={`${mode}-${focus}`}>
                    <span>{focusLive ? t.now : mode === "day" ? t.today : t.tonight}</span>
                    <b>{fmtMin(focusLive ? now : fp.a, L)}</b>
                    <em className={fp.good ? undefined : s.wait}><i />{fp.good ? t.good : t.wait}</em>
                    <small>{L === "hi" ? `${fp.name} ${fmtMin(fp.b, L)} ${t.until}` : `${fp.name} ${t.until} ${fmtMin(fp.b, L)}`}</small>
                  </div>
                )}
              </div>
              <div className={s.ends}>
                {mode === "day" ? (
                  <><span><b>{fmtMin(rise, L)}</b>{t.sunrise}</span><span><b>{fmtMin(set, L)}</b>{t.sunset}</span></>
                ) : (
                  <><span><b>{fmtMin(set, L)}</b>{t.sunset}</span><span><b>{fmtMin(parts[15]?.b ?? rise, L)}</b>{t.sunrise}</span></>
                )}
              </div>

              <h3 className={s.h}>{t.todayH}</h3>
              <table className={cx(s.tab, s.five)}>
                <thead><tr><th>{t.part}</th><th>{t.todayCol}</th><th>{t.untilCol}</th></tr></thead>
                <tbody>
                  {five.map(([label, value, until, warn]) => (
                    <tr key={label}>
                      <td>{label}</td>
                      <td>{warn && <i className={cx(s.dot, s.dotAvoid)} />}<b>{value}</b></td>
                      <td>{until}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {explainPayload && <PlainWords payload={explainPayload} t={t} />}

              {blessed.length > 0 && (<><h3 className={s.h}>{t.blessH}</h3>{timeTable(blessed, s.dotBless)}</>)}
              {avoid.length > 0 && (<><h3 className={s.h}>{t.avoidH}</h3>{timeTable(avoid, s.dotAvoid)}</>)}

              <h3 className={s.h}>{t.smH}</h3>
              <table className={s.tab}>
                <thead><tr><th></th><th>{t.rise}</th><th>{t.set}</th></tr></thead>
                <tbody>
                  <tr>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <td><img src="/planets/sun.webp" alt="" className={s.ti} />{t.sun}</td>
                    <td>{fmtT(p.sun.rise, L)}</td><td>{fmtT(p.sun.set, L)}</td>
                  </tr>
                  <tr>
                    <td><span className={s.ti}><MoonPhase age={ageFromTithi(p.tithi.num)} /></span>{t.moon}</td>
                    <td>{fmtT(p.moon.rise, L) || "—"}</td><td>{fmtT(p.moon.set, L) || "—"}</td>
                  </tr>
                </tbody>
              </table>

              <h3 className={s.h}>{t.yearH}</h3>
              <table className={s.tab}>
                <tbody>
                  <tr><td>{t.month}</td><td>{masaWord(p.masa.amanta, !!p.masa.isAdhika, L)}</td></tr>
                  {Number.isFinite(p.masa.ritu) && RITU[L][p.masa.ritu] && <tr><td>{t.season}</td><td>{RITU[L][p.masa.ritu]}</td></tr>}
                  <tr><td>{t.year}</td><td>{p.samvat.vikram}</td></tr>
                  <tr><td>{t.shaka}</td><td>{p.samvat.shaka}</td></tr>
                  <tr><td>{t.path}</td><td>{ayanaWord(p.masa.ayana, L)}</td></tr>
                </tbody>
              </table>
              <div className={s.foot} />
            </>
          )}
        </div>
        <div className={s.scrollBot}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/panchang/farmaan-bottom.webp" alt="" />
        </div>
      </div>
    </div>
  );
}
