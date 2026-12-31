"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarBlank, CaretDown, CaretLeft, CaretRight, Check, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { useUserCoords } from "@/lib/user-coords";
import { SYSTEMS, isSystem, type CalDay, type CalMonth, type ObservanceId, type RegionalSystem, type SearchHit } from "@/lib/calendar/types";
import { BottomSheet } from "../muhurat/sheet";
import { computePanchang as quickPanchang } from "@/lib/panchang";
import { sunriseSunset } from "@/lib/astro-core";
import { useCatalog, getFestivals, tr, type Festival } from "@/lib/catalog";
import {
  AVOID, MONTH, STAR, WEEKDAY, YOGA,
  chogWord, fmtMin, lunarSpecial, masaIndex, masaWord, masaWordAt, resolvePlace, tithiLong, tithiNext,
  toMin, useDayPanchang, useNowMinutes, type Lang, type Place,
} from "../panchang/core";
import { MoonPhase, ageFromTithi } from "../panchang/moon";
import s from "./calendar.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const T = {
  en: {
    title: "Hindu Calendar", today: "Today", prev: "Previous month", next: "Next month", back: "Back",
    wk: ["S", "M", "T", "W", "T", "F", "S"], fast: "Fast day", fest: "Festival",
    star: "Star of the day", quality: "Day's quality", month: "Hindu month", year: "Hindu year",
    sm: "Sun and Moon", sunrise: "Sunrise", sunset: "Sunset", moonrise: "Moonrise", moonset: "Moonset",
    rightNow: "Right now", best: "Best time of the day", good: "A good time", wait: "Better to wait", none: "No good time today",
    through: "Through the day", avoid: "Better to avoid", now: "Now", avoidPre: "Avoid", to: "to", until: "until",
    waiting: "Working out the hours of this day",
    calendar: (name: string) => `${name} calendar`, which: "Which calendar do you follow?",
    find: "Search festivals and fasts", clear: "Clear search", searching: "Searching the next 12 months",
    found: (n: number) => (n === 1 ? "1 date in the next 12 months" : `${n} dates in the next 12 months`),
    nothing: "Nothing by that name in the next 12 months. Try Ekadashi, Full moon, New moon, Pradosh or a festival name.",
    searchFailed: "Could not search right now. Please try again.",
    keptOn: (name: string, date: string) => `${name} is kept on ${date}`,
  },
  hi: {
    title: "हिन्दू कैलेंडर", today: "आज", prev: "पिछला महीना", next: "अगला महीना", back: "वापस",
    wk: ["र", "सो", "मं", "बु", "गु", "शु", "श"], fast: "व्रत", fest: "त्योहार",
    star: "आज का नक्षत्र", quality: "योग", month: "हिन्दू मास", year: "विक्रम संवत",
    sm: "सूर्य और चंद्र", sunrise: "सूर्योदय", sunset: "सूर्यास्त", moonrise: "चंद्रोदय", moonset: "चंद्रास्त",
    rightNow: "अभी", best: "दिन का सबसे शुभ समय", good: "शुभ समय", wait: "रुकना अच्छा", none: "आज कोई शुभ समय नहीं",
    through: "दिन भर", avoid: "इनसे बचें", now: "अभी", avoidPre: "न करें", to: "से", until: "तक",
    waiting: "इस दिन के समय तैयार हो रहे हैं",
    calendar: (name: string) => `${name} पंचांग`, which: "आप कौन-सा पंचांग मानते हैं?",
    find: "त्योहार और व्रत खोजें", clear: "खोज साफ़ करें", searching: "अगले 12 महीनों में खोज रहे हैं",
    found: (n: number) => `अगले 12 महीनों में ${n} तिथियाँ`,
    nothing: "अगले 12 महीनों में इस नाम से कुछ नहीं मिला। एकादशी, पूर्णिमा, अमावस्या, प्रदोष या किसी त्योहार का नाम लिखें।",
    searchFailed: "अभी खोज नहीं हो सकी। फिर से कोशिश करें।",
    keptOn: (name: string, date: string) => `${name} ${date} को रखा जाएगा`,
  },
} as const;

// The regional calendars of the calendar engine, named in each language.
const SYSTEM_NAME: Record<RegionalSystem, { en: string; hi: string }> = {
  north: { en: "North Indian", hi: "उत्तर भारतीय" },
  gujarati: { en: "Gujarati", hi: "गुजराती" },
  marathi: { en: "Marathi", hi: "मराठी" },
  telugu: { en: "Telugu", hi: "तेलुगु" },
  kannada: { en: "Kannada", hi: "कन्नड़" },
  tamil: { en: "Tamil", hi: "तमिल" },
  malayalam: { en: "Malayalam", hi: "मलयालम" },
};
const SYSTEM_KEY = "divasya:calendar:system";
// The interface language is the best first guess at a tradition.
const SYSTEM_FOR_LANG: Record<string, RegionalSystem> = { ta: "tamil", te: "telugu", kn: "kannada", mr: "marathi" };
function initialSystem(uiLang: string): RegionalSystem {
  try {
    const v = localStorage.getItem(SYSTEM_KEY);
    if (isSystem(v)) return v;
  } catch { /* storage blocked */ }
  return SYSTEM_FOR_LANG[uiLang] ?? "north";
}

// The engine's monthly observances, in the screen's plain words; full and new
// moon read as festival days, the rest as fasts.
const OBS: Record<ObservanceId, { en: string; hi: string; k: "fast" | "fest" }> = {
  ekadashi: { en: "Ekadashi fast", hi: "एकादशी व्रत", k: "fast" },
  pradosh: { en: "Pradosh fast", hi: "प्रदोष व्रत", k: "fast" },
  purnima: { en: "Full moon", hi: "पूर्णिमा", k: "fest" },
  amavasya: { en: "New moon", hi: "अमावस्या", k: "fest" },
  sankashti: { en: "Sankashti Chaturthi", hi: "संकष्टी चतुर्थी", k: "fast" },
  vinayaka: { en: "Vinayaka Chaturthi", hi: "विनायक चतुर्थी", k: "fast" },
  shivaratri: { en: "Monthly Shivaratri", hi: "मासिक शिवरात्रि", k: "fast" },
  kalashtami: { en: "Kalashtami", hi: "कालाष्टमी", k: "fast" },
};
const obsWord = (id: string, fallback: string, L: Lang) => {
  const o = OBS[id as ObservanceId];
  return o ? o[L] : fallback;
};

type YMD = { y: number; m: number; d: number };
const ymdOf = (iso: string): YMD => { const [y, m, d] = iso.split("-").map(Number); return { y, m: m - 1, d }; };
const sameDay = (a: YMD, b: YMD) => a.y === b.y && a.m === b.m && a.d === b.d;
const isoDate = ({ y, m, d }: YMD) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const minsOf = (d: Date | null) => (d ? d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 : NaN);

/** The day's lunar facts at its sunrise, computed on the device (instant, for the grid and the first paint). */
function quickDay({ y, m, d }: YMD, lat: number, lon: number) {
  const noon = new Date(y, m, d, 12, 0, 0);
  const { sunrise, sunset } = sunriseSunset(noon, lat, lon);
  const at = sunrise ? new Date(sunrise.getTime() + 5 * 60000) : new Date(y, m, d, 6, 30);
  const p = quickPanchang(at, { lat, lon });
  return {
    at,
    tithiIdx: p.tithi.index,
    star: p.nakshatra.index,
    yoga: p.yoga.index,
    masaIdx: masaIndex(p.masa),
    rise: minsOf(sunrise),
    set: minsOf(sunset),
  };
}

/** Vikram year from the Gregorian date and the Hindu month (the year turns at Chaitra). */
const vikramOf = (y: number, m: number, masaIdx: number) => (m >= 3 ? y + 57 : m <= 1 ? y + 56 : masaIdx === 0 ? y + 57 : y + 56);

export function CalendarScreen() {
  const { back, haptic, profile, lang, uiLang, screen } = useApp();
  const L: Lang = lang === "hi" ? "hi" : "en";
  const t = T[L];
  // where the person lives: the geocoded profile place, else the nearest known city
  const coords = useUserCoords();
  const fallback = useMemo(() => resolvePlace(profile?.current_location), [profile?.current_location]);
  const place: Place = useMemo(
    () => (coords.source === "profile" ? { lat: coords.lat, lon: coords.lon, tz: coords.tz, name: coords.label, nameHi: coords.label } : fallback),
    [coords.source, coords.lat, coords.lon, coords.tz, coords.label, fallback],
  );
  const festivals = useCatalog<Festival[]>(getFestivals, []);
  const festById = useMemo(() => new Map(festivals.map((f) => [String(f.id), f])), [festivals]);
  const festName = (id: string, name: string) => {
    const f = festById.get(id);
    return f ? tr(L, f.name, f.name_hi) : name;
  };
  const nowMin = useNowMinutes(place.tz);

  const now = new Date();
  const today: YMD = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  // another screen may open a date or a search
  const dateParam = screen.params?.date;
  const askedDate = typeof dateParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? ymdOf(dateParam) : null;
  const [view, setView] = useState(() => (askedDate ? { y: askedDate.y, m: askedDate.m } : { y: today.y, m: today.m }));
  const [sel, setSel] = useState<YMD>(() => askedDate ?? today);

  const [slide, setSlide] = useState<0 | 1 | -1>(0);
  const [slideKey, setSlideKey] = useState(0);

  // the regional calendar the person follows
  const [system, setSystem] = useState<RegionalSystem>(() => initialSystem(uiLang));
  // until the person picks a calendar, it follows the language: switching to
  // Tamil shows the Tamil calendar at once (a picked one stays as picked)
  useEffect(() => { setSystem(initialSystem(uiLang)); }, [uiLang]);
  const [sysSheet, setSysSheet] = useState(false);
  const chooseSystem = (x: RegionalSystem) => {
    haptic(12);
    setSystem(x);
    setSysSheet(false);
    try { localStorage.setItem(SYSTEM_KEY, x); } catch { /* storage blocked */ }
  };

  // the month from the calendar engine: observances kept by their rules,
  // festivals, and the regional month and year of each day
  const [cal, setCal] = useState<CalMonth | null>(null);
  useEffect(() => {
    let on = true;
    const q = new URLSearchParams({
      year: String(view.y), month: String(view.m + 1), system,
      lat: String(place.lat), lon: String(place.lon), tz: place.tz,
    });
    fetch(`/api/calendar?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: CalMonth | null) => { if (on && d?.days) setCal(d); })
      .catch(() => { /* the phone's own numbers stand in */ });
    return () => { on = false; };
  }, [view.y, view.m, system, place.lat, place.lon, place.tz]);
  const calMonth = cal && cal.year === view.y && cal.month === view.m + 1 && cal.system === system ? cal : null;
  const calByDate = useMemo(() => new Map((calMonth?.days ?? []).map((d) => [d.date, d])), [calMonth]);

  // search over the next twelve months
  const searchParam = screen.params?.search;
  const [query, setQuery] = useState(() => (typeof searchParam === "string" ? searchParam : ""));
  const [hits, setHits] = useState<{ q: string; list: SearchHit[] | null; failed: boolean } | null>(null);
  const q3 = query.trim();
  const searching = q3.replace(/[^\p{L}]/gu, "").length >= 3;
  useEffect(() => {
    if (!searching) return;
    let on = true;
    const sp = new URLSearchParams({
      q: q3, from: isoDate(today), months: "12", system,
      lat: String(place.lat), lon: String(place.lon), tz: place.tz,
    });
    const timer = setTimeout(() => {
      fetch(`/api/calendar/search?${sp}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { hits: SearchHit[] }) => { if (on) setHits({ q: q3, list: d.hits, failed: false }); })
        .catch(() => { if (on) setHits({ q: q3, list: null, failed: true }); });
    }, 300);
    return () => { on = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q3, searching, system, place.lat, place.lon, place.tz]);
  const shownHits = searching && hits?.q === q3 ? hits : null;
  const openHit = (iso: string) => {
    haptic(8);
    const d = ymdOf(iso);
    setView({ y: d.y, m: d.m });
    setSel(d);
    setQuery("");
    setSlide(0);
    setSlideKey((k) => k + 1);
  };

  const festByDate = useMemo(() => {
    const map = new Map<string, Festival[]>();
    for (const f of festivals) {
      const k = (f.date || "").slice(0, 10);
      if (!k) continue;
      map.set(k, [...(map.get(k) ?? []), f]);
    }
    return map;
  }, [festivals]);

  // the month grid: the engine's festivals and observances (kept by their
  // rules) decide festival and fast tiles; until it answers, each date's
  // lunar day at sunrise on the phone does
  const monthDays = useMemo(() => {
    const days = new Date(view.y, view.m + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const ymd = { y: view.y, m: view.m, d: i + 1 };
      const cd = calByDate.get(isoDate(ymd));
      if (cd) {
        const kept = cd.observances.filter((o) => o.on === "observed");
        const kind: "fast" | "fest" | null = cd.festivals.length ? "fest"
          : kept.some((o) => OBS[o.id]?.k === "fest") ? "fest"
          : kept.length ? "fast" : null;
        return { d: i + 1, kind };
      }
      const q = quickDay(ymd, place.lat, place.lon);
      const fest = festByDate.get(isoDate(ymd));
      const lunar = lunarSpecial(q.tithiIdx, L);
      const kind: "fast" | "fest" | null = fest?.length ? "fest" : lunar?.k ?? null;
      return { d: i + 1, kind };
    });
  }, [view.y, view.m, place.lat, place.lon, festByDate, calByDate, L]);
  const firstWd = new Date(view.y, view.m, 1).getDay();

  // the chosen day: device numbers first, then the full engine from the API
  const isToday = sameDay(sel, today);
  const q = useMemo(() => quickDay(sel, place.lat, place.lon), [sel, place.lat, place.lon]);
  const api = useDayPanchang(place, isToday ? null : q.at, isToday ? `today-${isoDate(today)}` : `d-${isoDate(sel)}`, isToday);

  const tithiNum = api?.tithi.num ?? q.tithiIdx + 1;
  const starIdx = api?.nakshatra.index ?? q.star;
  const yogaIdx = api?.yoga.index ?? q.yoga;
  const cd: CalDay | undefined = calByDate.get(isoDate(sel));
  const solar = system === "tamil" || system === "malayalam";
  // North Indian reads the month as before; the other traditions take the engine's regional month
  const masaText = system !== "north" && cd
    ? (solar && cd.regional.day ? `${cd.regional.month} ${cd.regional.day}` : cd.regional.month)
    : api ? masaWord(api.masa.amanta, !!api.masa.isAdhika, L) : masaWordAt(q.masaIdx, false, L);
  const year = cd?.regional.year ?? api?.samvat.vikram ?? vikramOf(sel.y, sel.m, q.masaIdx);
  const rise = api ? toMin(api.sun.rise) : q.rise;
  const set = api ? toMin(api.sun.set) : q.set;
  const wd = new Date(sel.y, sel.m, sel.d).getDay();

  const specials: string[] = [];
  const keptElsewhere: { name: string; date: string }[] = [];
  if (cd) {
    for (const f of cd.festivals) specials.push(festName(f.id, f.name));
    for (const o of cd.observances) {
      const w = obsWord(o.id, o.name, L);
      if (o.on === "observed") { if (!specials.includes(w)) specials.push(w); }
      else {
        const k = ymdOf(o.observedOn);
        keptElsewhere.push({ name: w, date: `${WEEKDAY[L][new Date(k.y, k.m, k.d).getDay()]}, ${k.d} ${MONTH[L][k.m]}` });
      }
    }
  } else {
    for (const f of festByDate.get(isoDate(sel)) ?? []) specials.push(tr(L, f.name, f.name_hi));
    const lunar = lunarSpecial(tithiNum - 1, L);
    if (lunar && !specials.includes(lunar.t)) specials.push(lunar.t);
  }

  // the day in eight parts, with the three periods to avoid laid over them
  const parts = useMemo(() => {
    if (!api) return [];
    const list = api.choghadiya.filter((c) => !c.night).map((c) => ({
      name: chogWord(c.name, L), good: c.good, from: toMin(c.from), to: toMin(c.to), art: null as string | null,
    }));
    for (const av of AVOID) {
      const k = api.kaals.find((x) => x.code === av.code);
      if (!k) continue;
      const hit = list.find((x) => Math.abs(x.from - toMin(k.from)) <= 2);
      if (hit) { hit.good = false; hit.name = L === "hi" ? av.hi : av.en; hit.art = av.art; }
    }
    return list;
  }, [api, L]);
  const avoid = useMemo(() => {
    if (!api) return [];
    return AVOID.map((av) => {
      const k = api.kaals.find((x) => x.code === av.code);
      return k ? { ...av, a: toMin(k.from), b: toMin(k.to) } : null;
    }).filter((x): x is (typeof AVOID)[number] & { a: number; b: number } => !!x).sort((x, y) => x.a - y.a);
  }, [api]);

  const cur = isToday ? parts.findIndex((p) => nowMin >= p.from && nowMin < p.to) : -1;
  const best = parts.find((p) => p.good && p.name === chogWord("Amrit", L)) ?? parts.find((p) => p.good);
  const focus = cur >= 0 ? parts[cur] : best;
  const focusIdx = focus ? parts.indexOf(focus) : -1;
  const C = 2 * Math.PI * 18;
  const left = cur >= 0 && focus ? (focus.to - nowMin) / (focus.to - focus.from) : 1;

  // swipe row: centre the current (or best) period
  const slotsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sl = slotsRef.current;
    const c = sl?.children[focusIdx] as HTMLElement | undefined;
    if (sl && c) sl.scrollTo({ left: c.offsetLeft - (sl.clientWidth - c.clientWidth) / 2, behavior: "smooth" });
  }, [focusIdx, parts.length, sel]);

  // sun's place on its arc: now for today, midday for any other day
  const f = isToday && Number.isFinite(rise) && Number.isFinite(set) ? Math.min(1, Math.max(0, (nowMin - rise) / (set - rise))) : 0.5;
  const ang = Math.PI * (1 - f);
  const sunX = 150 + 130 * Math.cos(ang), sunY = 120 - 105 * Math.sin(ang);

  const shift = (n: 1 | -1) => {
    haptic(8);
    setView((v) => {
      let m = v.m + n, y = v.y;
      if (m < 0) { m = 11; y--; }
      if (m > 11) { m = 0; y++; }
      return { y, m };
    });
    setSlide(n);
    setSlideKey((k) => k + 1);
  };
  const goToday = () => {
    haptic(8);
    setView({ y: today.y, m: today.m });
    setSel(today);
    setSlide(0);
    setSlideKey((k) => k + 1);
  };
  const touchX = useRef<number | null>(null);

  const timeRange = (a: number, b: number) => (L === "hi" ? `${fmtMin(a, L)} से ${fmtMin(b, L)} तक` : `${fmtMin(a, L)} to ${fmtMin(b, L)}`);

  return (
    <div className={s.page}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={t.back}><CaretLeft size={20} weight="bold" /></button>
        <div className={s.title}>{t.title}</div>
        <button className={s.ic} onClick={goToday} aria-label={t.today}><CalendarBlank size={21} /></button>
      </div>

      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        {/* which regional calendar */}
        <button className={s.sys} onClick={() => { haptic(8); setSysSheet(true); }}>
          <span>{t.calendar(SYSTEM_NAME[system][L])}</span>
          <CaretDown size={14} weight="bold" />
        </button>

        {/* month */}
        <div className={s.month}>
          <button className={s.arw} onClick={() => shift(-1)} aria-label={t.prev}><CaretLeft size={16} weight="bold" /></button>
          <div className={s.mname}><b>{MONTH[L][view.m]}</b><span>{view.y}</span></div>
          <button className={s.arw} onClick={() => shift(1)} aria-label={t.next}><CaretRight size={16} weight="bold" /></button>
        </div>
        <div className={s.wk}>{t.wk.map((w, i) => <span key={i}>{w}</span>)}</div>
        <div
          key={slideKey}
          className={cx(s.grid, slide > 0 && s.slideL, slide < 0 && s.slideR)}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchX.current == null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) shift(dx < 0 ? 1 : -1);
          }}
        >
          {Array.from({ length: firstWd }, (_, i) => <span key={`b${i}`} />)}
          {monthDays.map((c) => {
            const ymd = { y: view.y, m: view.m, d: c.d };
            return (
              <button
                key={c.d}
                className={cx(s.cell, c.kind === "fast" && s.fast, c.kind === "fest" && s.fest, sameDay(ymd, today) && s.today, sameDay(ymd, sel) && s.sel)}
                data-feel="select"
                onClick={() => setSel(ymd)}
              >
                <b>{c.d}</b>
              </button>
            );
          })}
        </div>
        <div className={s.legend}>
          <span><i className={cx(s.sw, s.swFast)} />{t.fast}</span>
          <span><i className={cx(s.sw, s.swFest)} />{t.fest}</span>
          <span><i className={cx(s.sw, s.swNow)} />{t.today}</span>
        </div>

        {/* find a festival or fast in the year ahead */}
        <label className={s.find}>
          <MagnifyingGlass size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.find}
            enterKeyHint="search"
            aria-label={t.find}
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label={t.clear}><X size={16} weight="bold" /></button>
          )}
        </label>
        {searching && (
          <div className={s.hits}>
            {!shownHits ? (
              <p className={s.hitNote}>{t.searching}</p>
            ) : shownHits.failed ? (
              <p className={s.hitNote}>{t.searchFailed}</p>
            ) : !shownHits.list?.length ? (
              <p className={s.hitNote}>{t.nothing}</p>
            ) : (
              <>
                <p className={s.hitNote}>{t.found(shownHits.list.length)}</p>
                {shownHits.list.map((h) => {
                  const k = ymdOf(h.date);
                  const name = h.kind === "festival" ? festName(h.id, h.name) : obsWord(h.id, h.name, L);
                  return (
                    <button key={`${h.kind}${h.id}${h.date}`} className={s.hit} onClick={() => openHit(h.date)}>
                      <span className={s.hitDate}><b>{k.d}</b><span>{MONTH[L][k.m]}</span></span>
                      <span className={s.hitText}>
                        <b>{name}</b>
                        <span>{WEEKDAY[L][h.weekday]}, {k.y}</span>
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* the chosen day */}
        <section className={s.day} key={isoDate(sel)}>
          <div className={s.moon}><MoonPhase age={ageFromTithi(tithiNum)} /></div>
          <span className={s.dwk}>{isToday ? `${t.today}, ${WEEKDAY[L][wd]}` : WEEKDAY[L][wd]}</span>
          <b className={s.dnum}>{sel.d}</b>
          <span className={s.dmo}>{MONTH[L][sel.m]} {sel.y}</span>
          <div className={s.ltxt}>
            <b>{tithiLong(tithiNum, L)}</b>
            {api?.tithi.endsAt && (
              <span>
                {L === "hi"
                  ? `${fmtMin(toMin(api.tithi.endsAt), L)} से ${tithiNext(tithiNum, L)}`
                  : `Moves to ${tithiNext(tithiNum, L)} at ${fmtMin(toMin(api.tithi.endsAt), L)}`}
              </span>
            )}
          </div>
          {specials.length > 0 && (
            <div className={s.chips}>{specials.map((x) => <span key={x} className={s.chip}>{x}</span>)}</div>
          )}
          {keptElsewhere.map((k) => <span key={k.name} className={s.kept}>{t.keptOn(k.name, k.date)}</span>)}
        </section>

        <div className={s.tiles}>
          <div className={s.tile}><span className={s.tag}>{t.star}</span><b>{STAR[L][starIdx] ?? ""}</b></div>
          <div className={s.tile}><span className={s.tag}>{t.quality}</span><b>{YOGA[L][yogaIdx] ?? ""}</b></div>
          <div className={s.tile}><span className={s.tag}>{t.month}</span><b>{masaText}</b></div>
          <div className={s.tile}><span className={s.tag}>{L === "hi" && system !== "north" && system !== "gujarati" ? "हिन्दू वर्ष" : t.year}</span><b>{year}</b></div>
        </div>

        {/* sun and moon */}
        <section className={s.sky}>
          <span className={s.tag}>{t.sm}</span>
          <svg viewBox="0 0 300 130" className={s.arc}>
            <path className={s.arcBg} d="M20 120 A130 105 0 0 1 280 120" />
            <path className={s.arcDone} d="M20 120 A130 105 0 0 1 280 120" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - f} />
            <g className={s.sun} style={{ transform: `translate(${sunX.toFixed(1)}px, ${sunY.toFixed(1)}px)` }}>
              <image href="/planets/sun.webp" x="-17" y="-17" width="34" height="34" />
            </g>
          </svg>
          <div className={s.sunrow}>
            <div><b>{fmtMin(rise, L)}</b><span>{t.sunrise}</span></div>
            <div><b>{fmtMin(set, L)}</b><span>{t.sunset}</span></div>
          </div>
          {api && (
            <div className={s.moonrow}>
              <div><span className={s.mini}><MoonPhase age={ageFromTithi(tithiNum)} /></span><span><b>{fmtMin(toMin(api.moon.rise), L) || "—"}</b>{t.moonrise}</span></div>
              <div><span className={s.mini}><MoonPhase age={ageFromTithi(tithiNum)} /></span><span><b>{fmtMin(toMin(api.moon.set), L) || "—"}</b>{t.moonset}</span></div>
            </div>
          )}
        </section>

        {!api ? (
          <p className={s.waiting} style={{ marginTop: 40 }}>{t.waiting}</p>
        ) : (
          <>
            {/* right now, or for another day its best stretch */}
            <h3 className={s.h}>{cur >= 0 ? t.rightNow : t.best}</h3>
            <div className={cx(s.nowc, focus && !focus.good && s.nowBad)}>
              <div className={s.nowtxt}>
                <b>{!focus ? t.none : cur >= 0 ? (focus.good ? t.good : t.wait) : focus.name}</b>
                {focus && (
                  <span>
                    {cur >= 0
                      ? (L === "hi" ? `${focus.name} ${fmtMin(focus.to, L)} ${t.until}` : `${focus.name} ${t.until} ${fmtMin(focus.to, L)}`)
                      : timeRange(focus.from, focus.to)}
                  </span>
                )}
              </div>
              <svg className={s.ring} viewBox="0 0 44 44">
                <circle className={s.ringBase} cx="22" cy="22" r="18" />
                <circle className={s.ringLeft} cx="22" cy="22" r="18" strokeDasharray={C} strokeDashoffset={C * (1 - left)} />
              </svg>
            </div>

            {/* through the day */}
            <h3 className={s.h}>{t.through}</h3>
            <div className={cx(s.slots, "no-scrollbar")} ref={slotsRef}>
              {parts.map((p, i) => (
                <div key={i} className={cx(s.slot, !p.good && s.slotBad, i === cur && s.slotCur)}>
                  {i === cur && <em className={s.nowTag}>{t.now}</em>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.art ? <img src={p.art} alt="" /> : <i className={s.sd} />}
                  <b>{fmtMin(p.from, L)}</b>
                  <span>{p.name}</span>
                </div>
              ))}
            </div>

            {/* better to avoid */}
            <h3 className={s.h}>{t.avoid}</h3>
            <div className={s.avl}>
              {avoid.map((r) => {
                const on = isToday && nowMin >= r.a && nowMin < r.b;
                return (
                  <div key={r.code} className={s.avr}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.art} alt="" />
                    <div className={s.avm}>
                      <b>{L === "hi" ? r.hi : r.en}{on && <em className={s.nowTag}>{t.now}</em>}</b>
                      <span>{L === "hi" ? `${r.whyHi} ${t.avoidPre}` : `${t.avoidPre}: ${r.whyEn.toLowerCase()}`}</span>
                    </div>
                    <div className={s.avtm}>
                      <b>{fmtMin(r.a, L)}</b>
                      <span>{L === "hi" ? `${fmtMin(r.b, L)} तक` : `to ${fmtMin(r.b, L)}`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <BottomSheet open={sysSheet} onClose={() => setSysSheet(false)} title={t.which}>
        <div className={s.opts}>
          {SYSTEMS.map((x) => (
            <button key={x.id} className={cx(s.opt, x.id === system && s.optOn)} onClick={() => chooseSystem(x.id)}>
              <b>{SYSTEM_NAME[x.id][L]}</b>
              <Check size={18} weight="bold" className={s.tick} />
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
