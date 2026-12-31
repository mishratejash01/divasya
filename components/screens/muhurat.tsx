"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CaretDown, CaretLeft, Check } from "@phosphor-icons/react";
import type { MuhurtaDay } from "@/lib/muhurta/index";
import { authHeaders, usePremiumAccess } from "@/lib/premium-client";
import { useUserCoords } from "@/lib/user-coords";
import { useApp } from "../app-context";
import { Iconify } from "../iconify";
import { PremiumLock } from "../premium-gate";
import "../muhurat/icons";
import { BottomSheet } from "../muhurat/sheet";
import { PlaceInput } from "../place-input";
import s from "../muhurat/muhurat.module.css";

/* ------------------------------------------------------------------ *
 * Good Day Finder (muhurat). One tappable sentence asks the question.
 * The muhurta engine (POST /api/muhurta, premium "muhurta") scores every
 * day in the range from its panchang where the person is, then weighs it
 * against their own chart: the day's star counted from their birth star
 * (Tara bala) and the day's Moon counted from their Moon sign (Chandra
 * bala). It returns the best days; the page shows the best one, more good
 * days and the whole range at a glance. The best time on a day is that
 * day's Abhijit window from the panchang engine (/api/panchang).
 * ------------------------------------------------------------------ */

type Rating = MuhurtaDay["rating"];
type Lang = "en" | "hi";

const ACTS: { id: string; en: string; enShort?: string; hi: string; hiShort?: string; icon: string }[] = [
  { id: "marriage", en: "Wedding", hi: "विवाह", icon: "game-icons:diamond-ring" },
  { id: "griha_pravesh", en: "Moving into a new home", enShort: "New home", hi: "गृह प्रवेश", icon: "game-icons:house" },
  { id: "vehicle", en: "Buying a vehicle", enShort: "New vehicle", hi: "वाहन खरीदना", hiShort: "नया वाहन", icon: "game-icons:city-car" },
  { id: "business", en: "Starting a business", enShort: "New business", hi: "व्यापार शुरू करना", hiShort: "नया व्यापार", icon: "game-icons:shop" },
  { id: "mundan", en: "First haircut", hi: "मुंडन", icon: "game-icons:scissors" },
  { id: "naamkaran", en: "Naming ceremony", hi: "नामकरण", icon: "game-icons:baby-face" },
];
const SPANS: { days: number; en: string; hi: string }[] = [
  { days: 30, en: "1 month", hi: "1 महीने" },
  { days: 60, en: "2 months", hi: "2 महीने" },
  { days: 90, en: "3 months", hi: "3 महीने" },
];
const CITIES = ["Varanasi", "Delhi", "Mumbai", "Kolkata", "Bengaluru", "Jaipur"];
const CITY_HI: Record<string, string> = { Varanasi: "वाराणसी", Delhi: "दिल्ली", Mumbai: "मुंबई", Kolkata: "कोलकाता", Bengaluru: "बेंगलुरु", Jaipur: "जयपुर" };
const WEEK = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  hi: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
};
const MON = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
};
const RATE: Record<Rating, { en: string; hi: string }> = {
  excellent: { en: "Excellent", hi: "उत्तम" },
  good: { en: "Good", hi: "अच्छा" },
  neutral: { en: "Neutral", hi: "सामान्य" },
  avoid: { en: "Avoid", hi: "टालें" },
};

// The engine's reasons, in plain words. Good points the engine scores but does
// not name (a fine lunar day, a kind day quality) are read from the absence of
// the matching warning, exactly as the engine scores them. The two personal
// checks come as their own fields.
const BAD: Record<string, { en: string; hi: string }> = {
  "Rikta tithi (avoid)": { en: "an empty lunar day", hi: "रिक्त तिथि" },
  Amavasya: { en: "new moon", hi: "अमावस्या" },
  "inauspicious yoga": { en: "an unlucky day quality", hi: "अशुभ योग" },
  "Bhadra (Vishti karana)": { en: "an unsteady half-day", hi: "भद्रा" },
  "Tuesday less ideal": { en: "Tuesday is less ideal for weddings", hi: "विवाह के लिए मंगलवार कम उचित" },
};
function reasonsOf(d: Day, lang: Lang) {
  const hi = lang === "hi";
  const r = new Set(d.reasons);
  // the two checks against the person's own chart, in one sentence
  const mine = [
    d.tara.good ? (hi ? "जन्म नक्षत्र" : "your birth star") : null,
    d.chandra.good ? (hi ? "चंद्र राशि" : "your Moon sign") : null,
  ].filter((x): x is string => !!x);
  const personal = !mine.length ? "" : hi ? `आपके ${mine.join(" और ")} के लिए शुभ।` : `Good for ${mine.join(" and ")}.`;
  const good: string[] = [];
  if (r.has("auspicious nakshatra")) good.push(hi ? "शुभ नक्षत्र" : "a lucky star rules the day");
  if (!r.has("Rikta tithi (avoid)") && !r.has("Amavasya")) good.push(hi ? "शुभ तिथि" : "a good lunar day");
  if (!r.has("inauspicious yoga")) good.push(hi ? "शुभ योग" : "a kind day quality");
  const bad: string[] = [];
  if (!d.tara.good) bad.push(hi ? "आपके जन्म नक्षत्र के लिए कम शुभ" : "less kind to your birth star");
  if (d.chandra.house === 8) bad.push(hi ? "चंद्रमा आपकी चंद्र राशि से आठवें घर में" : "the Moon sits in a hard place from your Moon sign");
  else if (!d.chandra.good) bad.push(hi ? "आपकी चंद्र राशि के लिए कम शुभ" : "less kind to your Moon sign");
  bad.push(...d.reasons.filter((x) => BAD[x]).map((x) => BAD[x][lang]));
  return { personal, good, bad };
}
const joinList = (arr: string[], lang: Lang) =>
  arr.length < 2 ? arr.join("") : `${arr.slice(0, -1).join(", ")}${lang === "hi" ? " और " : " and "}${arr[arr.length - 1]}`;

const parseDay = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const localISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type Place = { label: string; place?: string; lat?: number; lon?: number; tz?: string; here?: boolean };
/** one good day, as /api/muhurta returns it (best first) */
type Day = {
  date: string;
  weekday: number;
  score: number;
  rating: "excellent" | "good";
  tithi: { number: number; name: string };
  nakshatra: { index: number; name: string };
  yoga: string;
  reasons: string[];
  tara: { count: number; tara: number; name: string; good: boolean };
  chandra: { house: number; good: boolean };
};
type Resp = {
  location: { lat: number; lon: number; tz: string };
  janma: { nakshatra: string; rashi: string; approximate: boolean; birthPlaceFound: boolean };
  results: Day[];
  avoidCount: number;
  daysChecked: number;
};
type PanchangTimes = { muhurtas?: { code: string; from: string; to: string }[]; choghadiya?: { good: boolean; night: boolean; from: string; to: string }[] };
type Geo = { lat: number; lon: number; tz: string; display?: string };

// Places typed or picked by name, turned into coordinates once per session.
const geoCache = new Map<string, Geo | null>();
async function geocode(place: string): Promise<Geo | null> {
  const k = place.trim().toLowerCase();
  if (geoCache.has(k)) return geoCache.get(k) ?? null;
  const g = await fetch(`/api/geocode?place=${encodeURIComponent(place.trim())}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null) as Geo | null;
  const ok = g && Number.isFinite(g.lat) && Number.isFinite(g.lon) ? { ...g, tz: g.tz || "Asia/Kolkata" } : null;
  geoCache.set(k, ok);
  return ok;
}

function Ring({ score, rating }: { score: number; rating: Rating }) {
  const C = 2 * Math.PI * 26;
  return (
    <div className={`${s.score} ${s[rating] ?? ""}`}>
      <svg className={s.ring} viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="26" />
        <circle
          cx="32" cy="32" r="26" className={s.fill}
          style={{ strokeDasharray: C, strokeDashoffset: C * (1 - score / 100), ["--c" as string]: C } as CSSProperties}
        />
      </svg>
      <b>{score}</b>
    </div>
  );
}

function RateTag({ rating, label }: { rating: Rating; label: string }) {
  return <span className={`${s.rate} ${s[rating] ?? ""}`}><i />{label}</span>;
}

export function MuhuratScreen() {
  const { back, go, haptic, profile, user, lang: appLang } = useApp();
  const lang: Lang = appLang === "hi" ? "hi" : "en";
  const hi = lang === "hi";
  const access = usePremiumAccess("muhurta");
  const coords = useUserCoords();

  const homeCity = coords.source === "profile" ? coords.label : "";
  const [act, setAct] = useState(0);
  const [span, setSpan] = useState(30);
  // Where it will happen: where the person lives (from the profile) until
  // another place is picked here.
  const [chosen, setChosen] = useState<Place | null>(null);
  const loc: Place = chosen ?? { label: coords.label, lat: coords.lat, lon: coords.lon, tz: coords.tz };
  const [sheet, setSheet] = useState<null | "act" | "span" | "city">(null);
  const [query, setQuery] = useState("");

  const [data, setData] = useState<Resp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const bestH = useRef<HTMLHeadingElement>(null);

  // The good days come from the person's own chart: no birth date, no search.
  const dob = profile?.dob || "";
  const tob = profile?.tob || "";
  const birthplace = profile?.birthplace || "";
  const { lat: locLat, lon: locLon, tz: locTz, place: locPlace } = loc;
  useEffect(() => {
    if (!dob || access.locked) return;
    let on = true;
    setData(null); setErr(null); setPicked(null);
    const failed = hi ? "अभी दिन नहीं मिल सके।" : "Could not find the days right now.";
    (async () => {
      let where: Geo | null = locLat != null && locLon != null ? { lat: locLat, lon: locLon, tz: locTz || "Asia/Kolkata" } : null;
      if (!where && locPlace) where = await geocode(locPlace);
      if (!on) return;
      if (!where) {
        setErr(hi ? "यह स्थान नहीं मिला। पास का शहर चुनें।" : "That place could not be found. Try the nearest city.");
        return;
      }
      try {
        const r = await fetch("/api/muhurta", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await authHeaders()) },
          body: JSON.stringify({
            activity: ACTS[act].id, days: span,
            dob, tob: tob || null, place: birthplace,
            lat: where.lat, lon: where.lon, tz: where.tz,
          }),
        });
        const d = await r.json().catch(() => ({}));
        if (!on) return;
        if (!r.ok || !Array.isArray(d?.results)) {
          setErr(r.status === 401 ? (hi ? "शुभ दिन देखने के लिए साइन इन करें।" : "Please sign in to find your good days.")
            : r.status === 402 ? (hi ? "शुभ दिन खोजना प्रीमियम सुविधा है।" : "Find a Good Day is a premium feature.")
            : failed);
          return;
        }
        setData(d as Resp);
      } catch {
        if (on) setErr(failed);
      }
    })();
    return () => { on = false; };
  }, [act, span, locLat, locLon, locTz, locPlace, tries, dob, tob, birthplace, access.locked, hi]);

  const ranked = useMemo(() => data?.results ?? [], [data]);
  const byDate = useMemo(() => new Map(ranked.map((d) => [d.date, d])), [ranked]);
  const best = ranked[0];
  const shown = (picked && byDate.get(picked)) || best;
  const isBest = !picked || shown === best;
  const more = useMemo(() => ranked.slice(1).sort((a, b) => a.date.localeCompare(b.date)), [ranked]);
  // every day the engine checked, from today
  const allDays = useMemo(() => {
    if (!data) return [];
    const t = new Date();
    return Array.from({ length: data.daysChecked }, (_, i) => localISO(new Date(t.getFullYear(), t.getMonth(), t.getDate() + i)));
  }, [data]);

  // The best time on the shown day: its Abhijit window, or (on Wednesdays,
  // which have none) the first good daytime choghadiya.
  const [times, setTimes] = useState<Record<string, string | null>>({});
  const timeKey = shown && data ? `${data.location.lat},${data.location.lon},${shown.date}` : "";
  const known = timeKey in times;
  useEffect(() => {
    if (!timeKey || !shown || !data || known) return;
    let on = true;
    const { lat, lon, tz } = data.location;
    fetch(`/api/panchang?lat=${lat}&lon=${lon}&tz=${encodeURIComponent(tz)}&date=${shown.date}T12:00:00Z`)
      .then((r) => r.json())
      .then((p: PanchangTimes) => {
        const ab = p.muhurtas?.find((m) => m.code === "abhijit");
        const ch = p.choghadiya?.find((c) => c.good && !c.night);
        const w = ab || ch;
        if (on) setTimes((m) => ({ ...m, [timeKey]: w ? `${w.from} – ${w.to}` : null }));
      })
      .catch(() => {});
    return () => { on = false; };
  }, [timeKey, shown, data, known]);
  const bestTime = timeKey ? times[timeKey] : undefined;

  const actName = (i: number, short = false) => {
    const a = ACTS[i];
    return hi ? (short ? a.hiShort || a.hi : a.hi) : (short ? a.enShort || a.en : a.en);
  };
  const spanTxt = SPANS.find((x) => x.days === span)?.[lang] ?? "";

  const pickDay = (date: string) => {
    haptic(8);
    setPicked(date);
    requestAnimationFrame(() => bestH.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const setPlace = (p: Place) => setChosen(p);
  const choose = (fn: () => void) => { haptic(12); fn(); setSheet(null); };

  const share = async () => {
    haptic(8);
    if (!shown) return;
    const d = parseDay(shown.date);
    const text = hi
      ? `${actName(act)} के लिए शुभ दिन: ${WEEK.hi[d.getDay()]}, ${d.getDate()} ${MON.hi[d.getMonth()]}`
      : `A good day for ${actName(act).toLowerCase()}: ${WEEK.en[d.getDay()]}, ${d.getDate()} ${MON.en[d.getMonth()]}`;
    try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard?.writeText(text); } catch { /* dismissed */ }
  };

  const pickHere = () => {
    haptic(12);
    setSheet(null);
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setPlace({
        label: "Your location", here: true,
        lat: Number(p.coords.latitude.toFixed(4)), lon: Number(p.coords.longitude.toFixed(4)),
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
      }),
      () => {},
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  };

  const cities = useMemo(() => {
    const list = homeCity && !CITIES.includes(homeCity) ? [homeCity, ...CITIES] : CITIES;
    const q = query.trim().toLowerCase();
    return q ? list.filter((c) => c.toLowerCase().includes(q)) : list;
  }, [homeCity, query]);
  const typed = query.trim();

  // ---------------------------------------------------------------- render
  const actTok = (
    <button className={s.tok} onClick={() => { haptic(8); setSheet("act"); }}>
      <Iconify icon={ACTS[act].icon} width={24} height={24} className={s.tokIcon} />
      <span>{actName(act, true)}</span>
      <CaretDown size={16} weight="bold" className={s.car} />
    </button>
  );
  const spanTok = (
    <button className={s.tok} onClick={() => { haptic(8); setSheet("span"); }}>
      <span>{spanTxt}</span>
      <CaretDown size={16} weight="bold" className={s.car} />
    </button>
  );

  let heroBody: ReactNode;
  if (!dob) {
    heroBody = (
      <section className={s.best}>
        <p className={s.msg}>
          {user
            ? (hi ? "आपके शुभ दिन आपकी अपनी कुंडली से चुने जाते हैं। प्रोफ़ाइल में अपनी जन्म तिथि, समय और स्थान जोड़ें।"
                  : "Your good days are chosen from your own birth chart. Add your date, time and place of birth in your profile.")
            : (hi ? "आपके शुभ दिन आपकी अपनी कुंडली से चुने जाते हैं। साइन इन करके अपना जन्म विवरण जोड़ें।"
                  : "Your good days are chosen from your own birth chart. Sign in and add your birth details.")}
        </p>
        <div>
          <button className={s.retry} onClick={() => { haptic(8); go(user ? "profile" : "signin"); }}>
            {user ? (hi ? "प्रोफ़ाइल खोलें" : "Open profile") : (hi ? "साइन इन करें" : "Sign in")}
          </button>
        </div>
      </section>
    );
  } else if (err) {
    heroBody = (
      <section className={s.best}>
        <p className={s.msg}>{err}</p>
        <div><button className={s.retry} onClick={() => { haptic(8); setTries((n) => n + 1); }}>{hi ? "फिर से कोशिश करें" : "Try again"}</button></div>
      </section>
    );
  } else if (!data || !shown) {
    heroBody = (
      <section className={s.best}>
        <p className={s.msg}>
          {data
            ? (hi ? "इस अवधि में कोई शुभ दिन नहीं मिला। लंबी अवधि चुनकर देखें।" : "No good days in this range. Try a longer range.")
            : (hi ? "आपकी कुंडली से शुभ दिन खोजे जा रहे हैं…" : "Finding the good days from your chart…")}
        </p>
      </section>
    );
  } else {
    const d = parseDay(shown.date);
    const { personal, good, bad } = reasonsOf(shown, lang);
    const why = hi
      ? `${personal}${good.length ? ` अच्छी बातें: ${joinList(good, lang)}।` : ""}${bad.length ? ` ध्यान दें: ${joinList(bad, lang)}।` : ""}`
      : `${personal}${good.length ? ` Chosen because ${joinList(good, lang)}.` : ""}${bad.length ? ` Watch out: ${joinList(bad, lang)}.` : ""}`;
    const rateLabel = hi ? `${actName(act)} के लिए ${RATE[shown.rating].hi}` : `${RATE[shown.rating].en} for ${actName(act).toLowerCase()}`;
    heroBody = (
      <section className={s.best} key={`${shown.date}-${act}`}>
        <div className={s.btop}>
          <div className={s.bdate}>
            <RateTag rating={shown.rating} label={rateLabel} />
            <b className={s.bwk}>{WEEK[lang][d.getDay()]}</b>
            <b className={s.bday}>{d.getDate()} {MON[lang][d.getMonth()]}</b>
          </div>
          <Ring score={shown.score} rating={shown.rating} />
        </div>
        {bestTime ? (
          <div className={s.btime}><span>{hi ? "सबसे अच्छा समय" : "Best time"}</span><b>{bestTime}</b></div>
        ) : null}
        {why.trim() && <p className={s.bwhy}>{why.trim()}</p>}
        {data.janma.approximate && (
          <p className={s.bwhy}>
            {hi ? "आपकी प्रोफ़ाइल में जन्म समय नहीं है, इसलिए आपका जन्म नक्षत्र दोपहर के समय से पढ़ा गया है।"
                : "Your birth time is not in your profile, so your birth star is read for noon."}
          </p>
        )}
      </section>
    );
  }

  const placeName = loc.here ? (hi ? "आपका स्थान" : "Your location") : hi ? CITY_HI[loc.label] ?? loc.label : loc.label;

  return (
    <div className={s.root}>
      <div className={s.head}>
        <button className={s.ic} onClick={() => { haptic(8); back(); }} aria-label={hi ? "वापस" : "Back"}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <div className={s.title}>{hi ? "शुभ दिन खोजें" : "Find a Good Day"}</div>
        <button className={s.ic} onClick={share} aria-label={hi ? "साझा करें" : "Share"}>
          <Iconify icon="solar:share-linear" width={20} height={20} />
        </button>
      </div>

      <div className={`${s.scroll} no-scrollbar screen-bottom`}>
        {access.locked ? (
          <div className={s.lock}><PremiumLock product="muhurta" /></div>
        ) : (
          <>
            {/* the question, as one sentence you can tap */}
            <section className={s.ask}>
              {hi ? (
                <p>अगले {spanTok} में {actTok} के लिए सबसे अच्छा दिन खोजें</p>
              ) : (
                <p>Find the best day for {actTok} in the next {spanTok}</p>
              )}
              <button className={s.loc} onClick={() => { haptic(8); setQuery(""); setSheet("city"); }}>
                <Iconify icon="logos:google-maps" width={20} height={20} className={s.gmap} />
                <b>{placeName}</b>
                <span className={s.locch}>{hi ? "बदलें" : "Change"}</span>
              </button>
            </section>

            {/* the best day */}
            <h3 ref={bestH} className={`${s.h} ${s.hBest}`}>
              {isBest ? (hi ? "आपके लिए सबसे अच्छा दिन" : "Best day for you") : (hi ? "आपका चुना हुआ दिन" : "The day you picked")}
            </h3>
            {heroBody}

            {data && ranked.length > 0 && (
              <>
                {/* more good days */}
                <h3 className={s.h}>{hi ? "और शुभ दिन" : "More good days"}</h3>
                {more.length ? (
                  <div className={`${s.list} no-scrollbar`}>
                    {more.map((x) => {
                      const d = parseDay(x.date);
                      return (
                        <button key={x.date} className={s.day} onClick={() => pickDay(x.date)}>
                          <span className={s.dayWk}>{WEEK[lang][d.getDay()]}</span>
                          <b>{d.getDate()}</b>
                          <em>{MON[lang][d.getMonth()]}</em>
                          <RateTag rating={x.rating} label={RATE[x.rating][lang]} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className={s.none}>{hi ? "इस अवधि में और शुभ दिन नहीं हैं। लंबी अवधि चुनकर देखें।" : "No other good days in this range. Try a longer range."}</p>
                )}

                {/* at a glance: the good days among every day checked */}
                <h3 className={s.h}>{hi ? "एक नज़र में" : "At a glance"}</h3>
                <div className={s.glance}>
                  {allDays.map((iso) => {
                    const x = byDate.get(iso);
                    const d = parseDay(iso);
                    return (
                      <button
                        key={iso}
                        className={x ? s[x.rating] ?? "" : ""}
                        disabled={!x}
                        onClick={() => x && pickDay(iso)}
                        aria-label={`${d.getDate()} ${MON[lang][d.getMonth()]}${x ? `, ${RATE[x.rating][lang]}` : ""}`}
                      >
                        <span>{d.getDate()}</span>
                      </button>
                    );
                  })}
                </div>
                <div className={s.legend}>
                  <span><i className={s.lgEx} />{RATE.excellent[lang]}</span>
                  <span><i className={s.lgGd} />{RATE.good[lang]}</span>
                  <span><i className={s.lgNt} />{hi ? "बाकी दिन" : "Other days"}</span>
                </div>
                {data.avoidCount > 0 && (
                  <p className={s.avoidNote}>
                    {hi
                      ? `इस अवधि के ${data.daysChecked} में से ${data.avoidCount} दिन ${actName(act)} के लिए टालने योग्य हैं।`
                      : `${data.avoidCount} of the ${data.daysChecked} days in this range are best avoided for ${actName(act).toLowerCase()}.`}
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* choice sheets */}
      <BottomSheet
        open={sheet === "act"}
        onClose={() => setSheet(null)}
        title={hi ? "आप क्या करने वाले हैं?" : "What are you planning?"}
      >
        <div className={s.opts}>
          {ACTS.map((a, i) => (
            <button key={a.id} className={`${s.opt} ${i === act ? s.on : ""}`} onClick={() => choose(() => setAct(i))}>
              <span className={s.opti}><Iconify icon={a.icon} width={24} height={24} /></span>
              <b>{hi ? a.hi : a.en}</b>
              <Check size={18} weight="bold" className={s.tick} />
            </button>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "span"}
        onClose={() => setSheet(null)}
        title={hi ? "कितने आगे तक?" : "How far ahead?"}
      >
        <div className={s.opts}>
          {SPANS.map((x) => (
            <button key={x.days} className={`${s.opt} ${x.days === span ? s.on : ""}`} onClick={() => choose(() => setSpan(x.days))}>
              <b>{hi ? `अगले ${x.hi}` : `Next ${x.en}`}</b>
              <Check size={18} weight="bold" className={s.tick} />
            </button>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "city"}
        onClose={() => setSheet(null)}
        title={hi ? "यह कहाँ होगा?" : "Where will it happen?"}
      >
        <div className={s.opts}>
          <label className={s.search}>
            <Iconify icon="solar:magnifer-linear" width={18} height={18} />
            <PlaceInput
              value={query}
              onChange={setQuery}
              onPick={(p) => choose(() => setPlace(p.lat != null && p.lon != null
                ? { label: p.name, place: p.display, lat: p.lat, lon: p.lon, tz: p.tz }
                : { label: p.display, place: p.display }))}
              onKeyDown={(e) => { if (e.key === "Enter" && typed) choose(() => setPlace({ label: typed, place: typed })); }}
              placeholder={hi ? "शहर खोजें" : "Search a city"}
              enterKeyHint="search"
              wrapStyle={{ flex: 1, minWidth: 0 }}
              hi={hi}
            />
          </label>
          {typed && !cities.some((c) => c.toLowerCase() === typed.toLowerCase()) && (
            <button className={s.opt} onClick={() => choose(() => setPlace({ label: typed, place: typed }))}>
              <span className={s.opti}><Iconify icon="logos:google-maps" width={18} height={18} /></span>
              <b>{typed}</b>
            </button>
          )}
          <button className={`${s.opt} ${s.here}`} onClick={pickHere}>
            <span className={s.opti}><Iconify icon="solar:gps-bold" width={22} height={22} /></span>
            <b>{hi ? "मेरा अभी का स्थान" : "Use my current location"}</b>
          </button>
          {cities.length > 0 && <span className={s.sub}>{hi ? "लोकप्रिय" : "Popular"}</span>}
          {cities.map((c) => (
            <button
              key={c}
              className={`${s.opt} ${!loc.here && c === loc.label ? s.on : ""}`}
              onClick={() => choose(() => setPlace(c === homeCity ? { label: c, lat: coords.lat, lon: coords.lon, tz: coords.tz } : { label: c, place: c }))}
            >
              <span className={s.opti}><Iconify icon="logos:google-maps" width={18} height={18} /></span>
              <b>{hi ? CITY_HI[c] ?? c : c}</b>
              <Check size={18} weight="bold" className={s.tick} />
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

export default MuhuratScreen;
