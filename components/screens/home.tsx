"use client";

import { Fragment, useEffect, useRef, useState, useContext } from "react";
import { motion } from "framer-motion";
import { CaretRight } from "@phosphor-icons/react";
import { IconEye, IconGanesha, IconLotus, IconShare } from "../icons";
import { useApp, type ScreenName } from "../app-context";
import { NAV, NAV_ORDER, IOS_HIDDEN } from "../nav-map";
import { DeityPortrait, DevotionalIllustration, cx, type DevotionalIllustrationName } from "../ui";
import { Iconify } from "../iconify";
import { HomeHorizon } from "../home-horizon";
import { HomeMood } from "../home-mood";
import { HomeForYou } from "../home-for-you";
import { HomePromo } from "../home-promo";
import { ScreenParked } from "../reveal-text";
import { StateCard } from "./hidden-sacred";
import { SACRED_STATES } from "@/lib/hidden-sacred";
import { usePanchang } from "@/lib/use-panchang";
import { chogWord, vratWord } from "../panchang/core";
import {
  useCatalog, getUpcomingFestivals, getLibrary, getShlokaOfDay, getDailyHoroscope,
  Festival, Article, Shloka,
} from "@/lib/catalog";
import { rashiLabel } from "@/lib/astro";
import { isIosApp } from "@/lib/platform";
import { HomeStories, type Story } from "../home-stories";
import { HomeBands, type Band } from "../home-bands";
import { Typewriter } from "../typewriter";
import { LibraryImage } from "../library-image";
import { formatDate } from "@/lib/i18n/dates";

let firedOnce = false;

// The presiding devata for each weekday (Sun…Sat), drawn from our deity art.
const DEVATA_BY_DAY: { name: string; deva: string; image: string; line: string }[] = [
  { name: "Surya Dev", deva: "सूर्य देव", image: "/spot/deity-surya.webp", line: "Sunday is the day to honour the Sun." },
  { name: "Mahadev", deva: "महादेव", image: "/spot/deity-shiva.webp", line: "Monday belongs to Lord Shiva." },
  { name: "Hanuman Ji", deva: "हनुमान जी", image: "/spot/deity-hanuman.webp", line: "Tuesday for strength and courage." },
  { name: "Shri Ganesha", deva: "श्री गणेश", image: "/spot/deity-ganesha.webp", line: "Wednesday is Ganesha's day." },
  { name: "Shri Vishnu", deva: "श्री विष्णु", image: "/spot/deity-vishnu.webp", line: "Thursday is the best day to worship Vishnu." },
  { name: "Maa Lakshmi", deva: "माँ लक्ष्मी", image: "/spot/deity-lakshmi.webp", line: "Friday is devoted to the Devi." },
  { name: "Shani Dev", deva: "शनि देव", image: "/spot/deity-shani.webp", line: "Saturday is for Shani Dev." },
];

// Deep, patterned grounds for the story cards.
const STORY_GROUND = {
  indigo: "radial-gradient(120% 90% at 50% 18%, #1B2A54 0%, #0A1230 58%, #05060F 100%)",
  maroon: "radial-gradient(120% 90% at 50% 18%, #4A1220 0%, #2A0A12 58%, #140407 100%)",
  teal: "radial-gradient(120% 90% at 50% 18%, #123B3A 0%, #0A2422 58%, #05100F 100%)",
  saffron: "radial-gradient(120% 90% at 50% 18%, #6B2A08 0%, #3E1804 58%, #1C0B02 100%)",
};

// Rashi artwork keyed by the English sign name, for the horoscope card.
const RASHI_ART: Record<string, string> = {
  Aries: "/rashi/mesha.webp", Taurus: "/rashi/vrishabha.webp", Gemini: "/rashi/mithuna.webp",
  Cancer: "/rashi/karka.webp", Leo: "/rashi/simha.webp", Virgo: "/rashi/kanya.webp",
  Libra: "/rashi/tula.webp", Scorpio: "/rashi/vrishchika.webp", Sagittarius: "/rashi/dhanu.webp",
  Capricorn: "/rashi/makara.webp", Aquarius: "/rashi/kumbha.webp", Pisces: "/rashi/meena.webp",
};

type Block = {
  label: string;
  icon: string;
  art?: DevotionalIllustrationName;
  to: ScreenName;
  params?: Record<string, unknown>;
};

// Everything the app can do, grouped and surfaced on home.
//   stack — mark above the name, 3-up. For the two big sections, where the
//           tiles are the main way in and want presence.
//   row   — mark beside the name, 2-up. For the short utility list, where a
//           column of tall tiles would be all air.
// Home is a digest, not the directory. Each shelf shows the first few of its
// group and hands off to the category page for the rest — the full list lives
// in the Menu. Both read the same nav map, so they cannot disagree.
const SECTIONS: { title: string; tab: string; layout: "stack" | "row"; blocks: Block[] }[] =
  NAV_ORDER.map((id) => ({
    title: NAV[id].title,
    tab: id,
    // Every shelf reads the same way — a mark over the name, three to a row.
    // Guides used to be a row of pills; it now matches its neighbours.
    layout: "stack",
    // three fills the 3-up grid exactly, leaving no ragged last row.
    blocks: NAV[id].entries.slice(0, 3),
  }));

// Some tabs open their own page; some scroll to a section of this one. The
// chart, the astrology and devotion shelves, festivals and the guides are
// places worth leaving home for, so they navigate. Store and Library have their
// shelf right here, so they scroll to it — a tab with `to` navigates, a tab
// without it jumps to its section.
const TABS: { id: string; label: string; art: string; to?: ScreenName; params?: Record<string, unknown> }[] = [
  { id: "kundli", label: "My Kundli", art: "/home/tools/my-kundli.webp", to: "kundli" },
  { id: "astro", label: "Astro", art: "/home/tools/ai-jyotishi.webp", to: "category", params: { id: "astro" } },
  { id: "devotion", label: "Devotion", art: "/home/tools/my-mandir.webp", to: "category", params: { id: "devotion" } },
  { id: "festival", label: "Festival", art: "/home/tools/festivals.webp", to: "festivals" },
  { id: "store", label: "Store", art: "/home/tools/store.webp" },
  { id: "tools", label: "Guides", art: "/home/trust/tradition.webp", to: "category", params: { id: "tools" } },
  { id: "library", label: "Library", art: "/home/tools/darshan.webp" },
  // every other feature, grouped — the full map of the app
  { id: "more", label: "More", art: "/home/trust/tradition.webp", to: "menu" },
];

// Poster verses. Unlike festival dates these are safe to hold locally: they are
// ancient, fixed and among the best known lines in the tradition, so there is
// nothing to go stale or to get wrong by a day.
// Deep jewel grounds for the darshan cards. Saturated rather than merely dark:
// the temple records carry near-black greys that turn to mud at card size.
const DARSHAN_TINTS: [string, string][] = [
  ["#4A2472", "#241141"],  // deep violet
  ["#7E1D2E", "#430D19"],  // deep maroon
  ["#0F4F49", "#062B27"],  // deep teal
  ["#8A3B08", "#4E1F03"],  // burnt saffron
  ["#153C6B", "#081F3B"],  // deep indigo
  ["#5B2160", "#2E0F32"],  // deep plum
];

// Our own Cloudinary copies of credited Wikimedia artwork (see
// public/library/CREDITS.md) — no third-party or stock hotlinks.
// Our own 2D deity artwork (public/spot/deity-*.png) — transparent cutouts sat
// on a warm per-deity ground, rather than photographed murtis.
const HOME_DARSHAN = [
  { name: "Shri Krishna", deva: "श्री कृष्ण", image: "/spot/deity-krishna.webp", tint: "#2C6470" },
  { name: "Mahadev", deva: "महादेव", image: "/spot/deity-shiva.webp", tint: "#6E4E36" },
  { name: "Maa Durga", deva: "माँ दुर्गा", image: "/spot/deity-durga.webp", tint: "#A63D34" },
  { name: "Shri Ganesha", deva: "श्री गणेश", image: "/spot/deity-ganesha.webp", tint: "#B76C2A" },
];


export function HomeScreen() {
  const { go, haptic, sendPush, profile, lang, user, uiLang } = useApp();
  const ios = isIosApp();   // see the note in app-shell Screen()
  const bellRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const darshanRef = useRef<HTMLDivElement>(null);
  // home parked behind an open feature: its loops rest until it is shown again
  const parked = useContext(ScreenParked);

  // A guest has no chart yet, so the card invites rather than showing the
  // em-dashes of an empty rashi. Tapping it still opens My Kundli, which
  // explains what signing in unlocks.
  const isGuest = !user;
  const name = profile?.name || (isGuest ? "Namaste" : "Devotee");
  const rashi = isGuest
    ? "Sign in to see your chart and daily reading"
    : rashiLabel(profile || { rashi: null, dob: null });

  // Tabs without a destination scroll to their shelf on this page.
  const scrollToSection = (id: string) => {
    const sc = scrollRef.current;
    const el = sc?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!sc || !el) return;
    sc.scrollTo({ top: Math.max(0, el.offsetTop - 96), behavior: "smooth" });
  };

  // A quiet, continuous darshan rail: it pauses briefly when touched so a
  // devotee can inspect a card, then resumes from the same position.
  // It only runs while the rail is on screen, measures its width on resize
  // rather than every frame (reading scrollWidth per frame forced a layout 60
  // times a second — the single biggest CPU cost on home), and writes whole
  // pixels only, so the drift is smooth instead of jittering.
  useEffect(() => {
    const track = darshanRef.current;
    if (parked || !track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = 0;
    let pausedUntil = 0;
    // nothing is read during setup (that forced a full layout of home while it
    // was still mounting); sizes arrive from the observers, after layout
    let pos = 0;
    let written = 0;
    let loopWidth = 0;
    let fits = true;
    const measure = () => {
      loopWidth = track.scrollWidth / 2;
      fits = loopWidth <= track.clientWidth;
    };
    const pause = () => { pausedUntil = performance.now() + 3200; };
    const tick = (now: number) => {
      if (!last) last = now;
      if (now < pausedUntil) {
        pos = track.scrollLeft; // pick up wherever the finger left it
        written = Math.round(pos);
      } else if (!fits) {
        pos += (now - last) * 0.014;
        if (pos >= loopWidth) pos -= loopWidth;
        // compare with what we last wrote, never read scrollLeft back —
        // reading it forces a layout whenever anything else changed
        const px = Math.round(pos);
        if (px !== written) { track.scrollLeft = px; written = px; }
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const start = () => { if (!frame) { last = 0; pos = track.scrollLeft; written = Math.round(pos); frame = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    io.observe(track);
    track.addEventListener("pointerdown", pause);
    track.addEventListener("wheel", pause, { passive: true });
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      track.removeEventListener("pointerdown", pause);
      track.removeEventListener("wheel", pause);
    };
  }, [parked]);

  // live panchang from the jyotish-grade engine (server-side Swiss Ephemeris),
  // fetched via /api/panchang and refreshed every 2 min.
  const { panchang: pg } = usePanchang();
  const chog = pg?.active ?? null;
  // the engine names the period and the fast in Sanskrit; show them in the reader's language
  const pl = lang === "hi" ? "hi" : "en";
  const chogName = chog ? chogWord(chog.name, pl) : "";
  const vratName = vratWord(pg?.vrat, pl);
  // re-render each minute so the greeting stays current
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // backend content
  const festivals = useCatalog<Festival[]>(() => getUpcomingFestivals(3), []);
  const library = useCatalog<Article[]>(getLibrary, []);
  // Live darshan comes from /api/darshan with proof attached: only temples
  // whose stream verified minutes ago appear, with the exact live video id.
  const [temples, setTemples] = useState<
    { id: string; name: string; deity: string | null; location: string | null; videoId: string }[]
  >([]);
  useEffect(() => {
    // Live Darshan does not exist on iOS (guideline 5.2.3, see IOS_HIDDEN in
    // nav-map). Not fetching leaves `temples` empty, which removes every rail
    // that is keyed on it without a second condition to keep in sync.
    //
    // isIosApp() rather than the `ios` hook: the hook reports false on the
    // first paint to stay hydration-safe, and by the time it corrects itself
    // the request has already gone out and populated the rail. Effects run
    // after mount, where the synchronous check is accurate.
    if (isIosApp()) { setTemples([]); return; }
    let on = true;
    (async () => {
      try {
        const r = await fetch("/api/darshan");
        if (!r.ok) return;
        const d = (await r.json()) as {
          temples: { id: string; name: string; deity: string | null; location: string | null; live: { videoId: string } | null }[];
        };
        if (on) setTemples(
          d.temples.filter((t) => t.live).map((t) => ({
            id: t.id, name: t.name, deity: t.deity, location: t.location, videoId: t.live!.videoId,
          }))
        );
      } catch { /* the rail simply doesn't render */ }
    })();
    return () => { on = false; };
  }, [ios]);
  const [shloka, setShloka] = useState<Shloka | null>(null);
  const [horoscope, setHoroscope] = useState<string | null>(null);
  // Track settled-ness separately: an empty reading is a real answer, and
  // without this the placeholder shimmers forever when the reading can't load.
  const [horoscopeReady, setHoroscopeReady] = useState(false);
  useEffect(() => {
    let on = true;
    setHoroscopeReady(false);
    getShlokaOfDay().then((s) => on && setShloka(s));
    getDailyHoroscope(rashi.split(" ")[0])
      .then((h) => { if (on) { setHoroscope(h || null); setHoroscopeReady(true); } })
      .catch(() => { if (on) { setHoroscope(null); setHoroscopeReady(true); } });
    return () => { on = false; };
  }, [rashi]);

  const nextFestival = festivals[0];

  // One verse per day, stable for the whole day and different tomorrow.

  // The birth record, as labelled fields rather than a run of sentences. A
  // date and a place mean nothing on their own — "14 Aug 1995" could be
  // anything until something says Born above it. Only fields the profile
  // actually carries are rendered.
  const birthFields = [
    profile?.dob && {
      label: "Born",
      value: new Date(profile.dob + "T00:00:00").toLocaleDateString("en-IN", {
        day: "numeric", month: "short", year: "numeric",
      }),
    },
    profile?.tob && { label: "Time", value: profile.tob },
    profile?.birthplace && {
      label: "Place",
      // just the town in the field; the full string stays in the tooltip
      value: profile.birthplace.split(",")[0].trim(),
      title: profile.birthplace,
    },
  ].filter(Boolean) as { label: string; value: string; title?: string }[];

  useEffect(() => {
    if (firedOnce || !chog) return;
    firedOnce = true;
    const id = setTimeout(() => {
      sendPush({
        title: chog.good ? `${chogName} period is on` : `${chogName} period, pause new beginnings`,
        body: chog.good
          ? `An auspicious window until ${chog.to}.${vratName ? ` Today: ${vratName}.` : ""}`
          : `A better window opens at ${chog.to}.${vratName ? ` Today: ${vratName}.` : ""}`,
        tone: "auspicious",
      });
    }, 4200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendPush, chog]);

  // Scroll reveal — each .reveal block rises and un-blurs as it enters view.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.querySelectorAll(".reveal").forEach((el) => el.classList.add("reveal-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("reveal-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    root.querySelectorAll(".reveal:not(.reveal-in)").forEach((el) => io.observe(el));
    return () => io.disconnect();
    // re-scan when late-loading sections (library, festivals, live darshan) appear
  }, [library.length, temples.length, festivals.length]);

  // Right-column widgets on desktop — the horoscope prompt above Live Darshan,
  // set once and placed in the aside. On mobile they render inline instead.
  const horoCard = (
    <div className="px-2 py-2">
      <div className="flex items-center gap-2.5">
        {RASHI_ART[rashi.split(" ")[0]] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={RASHI_ART[rashi.split(" ")[0]]} alt="" className="h-12 w-12 shrink-0 object-contain" />
        ) : (
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[18px]"
            style={{ background: "var(--surface-2)", color: "var(--bhagwa-deep)", border: "1px solid var(--line-card)" }}
          >
            ★
          </span>
        )}
        <div className="min-w-0">
          <div className="eyebrow text-muted">Today&apos;s horoscope</div>
          <div className="font-display text-[15px] leading-tight text-ink">{rashi}</div>
        </div>
      </div>
      {horoscope ? (
        <p className="mt-2.5 measure text-[12px] leading-relaxed text-ink">{horoscope}</p>
      ) : horoscopeReady ? (
        <p className="mt-2.5 measure text-[12px] leading-relaxed text-muted">
          Your reading for today is ready to be drawn from your chart — ask the AI Jyotishi below.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="shimmer h-3 w-full rounded-full" style={{ background: "var(--surface-2)" }} />
          <div className="shimmer h-3 w-4/5 rounded-full" style={{ background: "var(--surface-2)" }} />
        </div>
      )}
      <button
        onClick={() => go("ai", { mode: "jyotishi" })}
        className="mt-3.5 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left active:scale-[0.99]"
        style={{
          background: "linear-gradient(135deg, #0F4F49 0%, #08302C 100%)",
          boxShadow: "0 8px 20px rgba(15,79,73,0.30)",
        }}
      >
        <span className="min-w-0 flex-1 text-[14px] font-semibold text-white">Ask the AI Jyotishi</span>
        <CaretRight size={16} weight="bold" className="shrink-0 text-white/90" />
      </button>
    </div>
  );

  // a live thumbnail is far lighter than a live iframe — the player embeds
  const darshanThumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const darshanVertical = temples.length > 0 && (
    <section className="rounded-2xl surface p-2.5">
      <div className="mb-2.5 flex items-end justify-between">
        <h3 className="section-title">Live Darshan</h3>
        <button onClick={() => go("temple")} className="flex items-center gap-1 text-[11px] text-ink">
          See all <CaretRight size={12} className="shrink-0" />
        </button>
      </div>
      {/* Compact rows: a small rectangular still, the name and place beside it —
          a video list, not a stack of tall posters. */}
      <div className="flex flex-col gap-2.5">
        {temples.slice(0, 6).map((t, i) => {
          const [from, to] = DARSHAN_TINTS[i % DARSHAN_TINTS.length];
          return (
            <button
              key={t.id}
              onClick={() => go("temple")}
              className="flex items-center gap-2.5 text-left"
            >
              <div
                className="relative h-12 w-[74px] shrink-0 overflow-hidden rounded-lg"
                style={{ background: `linear-gradient(125deg, ${from}, ${to})` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" src={darshanThumb(t.videoId)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                {/* everyone in this rail was proven live minutes ago */}
                <span className="absolute left-1 top-1 z-10 flex items-center gap-0.5 rounded-[2px] px-1 py-[1px] text-[7.5px] font-medium text-white" style={{ background: "#E11900" }}>
                  <span className="h-[3px] w-[3px] rounded-full bg-white" />Live
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium text-ink">{t.name}</div>
                <div className="truncate text-[10.5px] text-muted">{t.deity}, {t.location}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );

  // "Updates" stories — the day's devata, verse, festival and panchang, opened
  // as immersive full-screen cards.
  const devata = DEVATA_BY_DAY[new Date().getDay()];
  const nextFest = festivals[0];
  const stories: Story[] = [
    {
      id: "devata",
      bubble: devata.image,
      ring: "linear-gradient(135deg, #F2B705, #C1440E)",
      label: "Deity of the day",
      kicker: "Deity of the day",
      title: lang === "hi" ? devata.deva : devata.name,
      subtitle: devata.line,
      image: devata.image,
      fit: "contain",
      ground: STORY_GROUND.indigo,
      cta: "Pray now",
      onCta: () => go("mandir"),
    },
    {
      id: "verse",
      bubble: "/spot/deity-ganesha.webp",
      ring: "linear-gradient(135deg, #E7A93E, #7A1D2E)",
      label: "Verse of the day",
      kicker: "Verse of the day",
      title: "Verse of the day",
      subtitle: shloka ? (lang === "hi" ? (shloka.meaning_hi ?? shloka.meaning) : shloka.meaning) : "Today's wisdom from the scriptures.",
      image: "/spot/deity-ganesha.webp",
      fit: "contain",
      ground: STORY_GROUND.maroon,
      cta: "Read more",
      onCta: () => go("sandesh"),
    },
    ...(nextFest ? [{
      id: "festival",
      bubble: "/spot/deity-durga.webp",
      ring: "linear-gradient(135deg, #F2B705, #B4564B)",
      label: nextFest.name,
      kicker: "Festival",
      title: nextFest.name,
      subtitle: nextFest.date ?? "An auspicious observance is near.",
      image: "/spot/deity-durga.webp",
      fit: "contain" as const,
      ground: STORY_GROUND.saffron,
      cta: "View details",
      onCta: () => go("festivals"),
    }] : []),
    {
      id: "panchang",
      bubble: "/home/quick/panchang.webp",
      ring: "linear-gradient(135deg, #6FBFA6, #0F4F49)",
      label: "Today's Panchang",
      kicker: "Today's Panchang",
      title: chog ? chogName : (pg?.tithiDisplay ?? "Panchang"),
      subtitle: pg ? `${pg.weekday}, ${pg.dateLabel}, sunrise ${pg.sunrise ?? "…"}` : "Today's timings and auspicious hours.",
      image: "/home/quick/panchang.webp",
      fit: "contain",
      ground: STORY_GROUND.teal,
      cta: "Open Panchang",
      onCta: () => go("panchang"),
    },
  ];

  // Grouped category bands — deep jewel headers over a tray of tools.
  const bands: Band[] = [
    {
      title: "Panchang and Auspicious Times",
      subtitle: "Lunar day, day periods and auspicious times for your day.",
      art: "/home/quick/panchang.webp",
      grad: "linear-gradient(135deg, #0F4F49 0%, #08302C 100%)",
      onOpen: () => go("panchang"),
      tools: [
        { label: "Panchang", img: "/home/tools/panchang.webp", onClick: () => go("panchang") },
        { label: "Auspicious Times", img: "/home/tools/muhurat.png", onClick: () => go("panchang") },
        { label: "Festivals", img: "/home/tools/festivals.webp", onClick: () => go("festivals") },
      ],
    },
    {
      title: "Astrology and Horoscope",
      subtitle: "Your chart, daily reading and expert astrologers.",
      art: "/home/quick/ai.webp",
      grad: "linear-gradient(135deg, #153C6B 0%, #0A1F3B 100%)",
      onOpen: () => go("category", { id: "astro" }),
      tools: [
        { label: "AI Jyotishi", img: "/home/tools/ai-jyotishi.webp", onClick: () => go("ai", { mode: "jyotishi" }) },
        { label: "My Kundli", img: "/home/tools/my-kundli.webp", onClick: () => go("kundli") },
        { label: "Talk to an Astrologer", img: "/home/tools/talk-jyotishi.webp", onClick: () => go("consult") },
      ],
    },
    {
      title: "Devotion & Puja",
      subtitle: "My Mandir, Mala Jaap and online puja.",
      art: "/spot/deity-durga.webp",
      grad: "linear-gradient(135deg, #5B2160 0%, #2E0F32 100%)",
      onOpen: () => go("category", { id: "devotion" }),
      tools: [
        { label: "My Mandir", img: "/home/tools/my-mandir.webp", onClick: () => go("mandir") },
        { label: "Mala Jaap", img: "/home/tools/mala-jaap.webp", onClick: () => go("mala") },
        { label: "Online Puja", img: "/home/tools/online-puja.webp", onClick: () => go("puja") },
        // Darshan is absent on iOS (guideline 5.2.3, see IOS_HIDDEN in nav-map).
        ...(ios ? [] : [{ label: "Darshan", img: "/home/tools/darshan.webp", onClick: () => go("temple") }]),
      ],
    },
    {
      title: "The Store",
      subtitle: "Rudraksha, prayer beads and puja items, delivered home.",
      art: "/home/quick/mala.webp",
      grad: "linear-gradient(135deg, #8A3B08 0%, #4E1F03 100%)",
      onOpen: () => go("shop"),
      tools: [
        { label: "Everything", img: "/home/tools/store.webp", onClick: () => go("shop") },
        { label: "Rudraksha", img: "/home/tools/rudraksha.png", onClick: () => go("shop") },
        { label: "My Orders", img: "/home/tools/my-orders.png", onClick: () => go("orders") },
      ],
    },
  ];

  return (
    <div ref={scrollRef} className="home-screen h-full overflow-y-auto no-scrollbar screen-bottom lg:pt-3">
      {/* Top bar — mobile only. Haldi ground, black marks, and a strip of text
          tabs beneath that jump to the sections below. The tabs are content,
          not destinations, so they don't repeat what the bottom bar does. */}
      <div
        className="sticky top-0 z-30 lg:hidden"
        style={{
          background: "linear-gradient(155deg, #C0440E 0%, #8A2B22 60%, #6E1D2E 100%)",
          borderBottomLeftRadius: 16,
          borderBottomRightRadius: 16,
        }}
      >
        <div
          className="flex items-center gap-3 gutter"
          style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 22px)", paddingBottom: 18 }}
        >
          <button onClick={() => go("menu")} aria-label="Menu" className="shrink-0">
            <Iconify icon="solar:hamburger-menu-linear" width={25} height={25} className="text-[#FBE8C6]" />
          </button>
          <button onClick={() => go("home")} aria-label="Divasya — Home" className="shrink-0">
            {/* The approved Divasya logo, drawn as a clean ivory knockout (via its
                own artwork as a mask) so the sun-over-the-i, crescent and ™ stay
                crisp on the deep header. */}
            <span
              role="img"
              aria-label="Divasya"
              className="wordmark-shimmer block"
              style={{
                height: 32,
                aspectRatio: "985 / 355",
                background: "#FDEFD6",
                WebkitMask: "url(/brand/divasya-wordmark-ink.png) center / contain no-repeat",
                mask: "url(/brand/divasya-wordmark-ink.png) center / contain no-repeat",
              }}
            />
          </button>
          {/* search every feature by name, everyday word or translated name */}
          <button
            onClick={() => { haptic(6); go("search"); }}
            aria-label="Search features"
            data-i18n-new
            className="ml-auto flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 py-2 text-left"
            style={{ background: "rgba(255,255,255,0.14)", maxWidth: 220 }}
          >
            <Iconify icon="solar:magnifer-linear" width={17} height={17} className="shrink-0 text-white" />
            <span className="truncate text-[12.5px] text-white">Search</span>
          </button>
          <div className="flex shrink-0 items-center gap-3.5">
            <button
              ref={bellRef}
              aria-label="Notifications"
              onClick={() =>
                chog &&
                sendPush({
                  title: chog.good ? `${chogName} period is on, an auspicious time` : `${chogName} period is on`,
                  body: `Until ${chog.to}.${vratName ? ` Today: ${vratName}.` : ""}`,
                  tone: "auspicious",
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ background: "rgba(255,255,255,0.14)" }}
            >
              <Iconify icon="solar:bell-linear" width={21} height={21} className="text-[#FBE8C6]" />
            </button>
          </div>
        </div>

        <div className="flex items-end gap-5 gutter overflow-x-auto no-scrollbar pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => { haptic(6); t.to ? go(t.to, t.params) : scrollToSection(t.id); }}
              className="shrink-0 whitespace-nowrap pb-1 pt-1 transition-opacity active:opacity-60"
            >
              <span className="text-[13px] font-medium text-[#FDEEDA]">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Desktop: a main feed on the left that itself bentos into two columns,
          and a fixed widget column on the right holding the AI Jyotishi prompt
          over Live Darshan. Mobile drops both and stays one plain column. */}
      <div className="lg:flex lg:items-start lg:gap-2.5 lg:px-2.5">
      <div className="home-bento min-w-0 lg:flex-1 lg:grid lg:grid-cols-2">

      {/* Updates — the day's stories as round bubbles that open full-screen. */}
      <div className="reveal lg:col-span-2">
        <HomeStories stories={stories} />
        {/* the day, as an endless ticker */}
        <div className="ticker mt-3" aria-hidden>
          <div className="ticker-track">
            {[0, 1].map((rep) => (
              <span key={rep} className="inline-flex">
                {[
                  ["tithi", "Lunar day", pg?.tithiDisplay],
                  ["nakshatra", "Star", pg?.nakshatra],
                  ["choghadiya", "Day period", chog ? `${chogName} until ${chog.to}` : null],
                  ["sunrise", "Sunrise", pg?.sunrise],
                  ["sunset", "Sunset", pg?.sunset],
                  ["rahu-kaal", "Shadow time", pg?.rahuKaal],
                  ["vrat", "Fast", vratName],
                ]
                  .filter(([, , v]) => v)
                  .map(([slug, k, v]) => (
                    <span key={`${rep}-${slug}`} className="ticker-item">
                      {/* small artifact per item — hides itself until the art exists */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/home/ticker/${slug}.webp`} alt="" className="ticker-art" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                      <span className="ticker-label">{k}</span>
                      <span className="ticker-value">{v}</span>
                      <span className="ticker-dot" />
                    </span>
                  ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* How is your mind today? — the day shaped around the person's mood */}
      <HomeMood />
      {/* shortcuts picked from the interests chosen at onboarding; nothing when none */}
      <HomeForYou />

      {/* Promo carousel — deep-jewel banners for the key journeys. */}
      <div className="reveal pt-2 lg:col-span-2">
        <HomePromo
          banners={[
            // app.webp's artwork is a phone showing the "Aaj ka darshan" shelf,
            // so on iOS it advertises a feature the app does not have. Until the
            // banner is redrawn it is dropped there, like the darshan slide below.
            ...(ios ? [] : [{ img: "/home/promo/app.webp", to: () => go("menu") }]),
            { img: "/home/promo/jyotishi.webp", to: () => go("consult") },
            { img: "/home/promo/kundli.webp", to: () => go("kundli") },
            ...(ios ? [] : [{ img: "/home/promo/darshan.webp", to: () => go("temple") }]),
            { img: "/home/promo/panchang.webp", to: () => go("panchang") },
            { img: "/home/promo/mala.webp", to: () => go("mala") },
            { img: "/home/promo/store.webp", to: () => go("shop") },
          ]}
        />
      </div>

      {/* Image-first devotional discovery: a small darshan window before the
          utility cards, so the home feed feels like a living temple rather
          than a directory of tools. */}
      {!ios && (
      <div className="reveal gutter pt-2 lg:col-span-2">
        <section className="home-darshan-shelf">
          <div className="home-darshan-heading">
            <div>
              <span className="home-darshan-kicker">Darshan today</span>
            </div>
            <button onClick={() => go("temple")} className="home-shelf-link flex items-center gap-0.5 text-[11px] text-ink">
              See all <CaretRight size={11} weight="bold" />
            </button>
          </div>
          <div ref={darshanRef} className="home-darshan-track no-scrollbar">
            {[...HOME_DARSHAN, ...HOME_DARSHAN].map((item, index) => (
              <button
                key={`${item.name}-${index}`}
                onClick={() => go("temple")}
                className="home-darshan-card"
                style={{ animationDelay: `${(index % HOME_DARSHAN.length) * 60}ms` }}
              >
                <span className="home-darshan-visual">
                  <span
                    className="home-darshan-tile"
                    style={{
                      background: `radial-gradient(78% 100% at 50% 100%, #FFF6DE 0%, #FFE2A2 22%, ${item.tint}5e 50%, ${item.tint}26 72%, ${item.tint}00 88%)`,
                    }}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img loading={index === 0 ? "eager" : "lazy"}
                    src={item.image}
                    alt=""
                    className="home-darshan-image"
                  />
                </span>
                <span className="home-darshan-name">{lang === "hi" ? item.deva : item.name}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
      )}

      {/* Aaj ka Sandesh — the anchor. With the day stated once above, this card
          carries only the verse, its reading and the share, so the shloka gets
          the room to actually land. */}
      <div className="gutter pt-2 lg:col-span-2">
        <motion.div
          data-sandesh-top
          className="relative px-2 py-3"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <button
            onClick={() => go("sandesh")}
            aria-label="Share today's verse"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full"
            style={{ border: "1px solid var(--line)", color: "var(--bhagwa-deep)" }}
          >
            <IconShare size={14} />
          </button>

          {/* The message in one language only — Devanagari verse in Hindi,
              plain English meaning in English — typed out like a typewriter. */}
          <Typewriter
            text={shloka ? (lang === "hi" ? shloka.deva : `“${shloka.meaning}”`) : "…"}
            className={cx("mx-auto mt-1 measure text-[19px] leading-[1.9] text-ink", lang === "hi" ? "font-deva" : "font-display italic")}
            style={{ textAlign: "center" }}
          />

          {/* a small gold ornament separates the verse from its meaning */}
          <div className="my-3 flex items-center justify-center gap-2.5" style={{ color: "var(--bhagwa)" }}>
            <span className="h-px w-10" style={{ background: "rgba(242,107,15,0.30)" }} />
            <span className="text-[10px]">✦</span>
            <span className="h-px w-10" style={{ background: "rgba(242,107,15,0.30)" }} />
          </div>

          {/* Hindi gets the translated meaning under the verse; English already
              showed its meaning as the verse, so it only needs the source. */}
          {lang === "hi" && shloka && (
            <p className="mx-auto measure text-[13px] leading-relaxed text-ink" style={{ textAlign: "center" }}>
              {shloka.meaning_hi ?? shloka.meaning}
            </p>
          )}
          {shloka?.source && (
            <p className="mt-2 text-center text-[11px] font-medium" style={{ color: "var(--bhagwa-deep)" }}>
              — {shloka.source}
            </p>
          )}
        </motion.div>
      </div>

      {/* The birth record. Two tiers rather than one stack of look-alike rows:
          who this is on top — portrait, name, sign — then the birth details
          beneath a rule as labelled fields. It reads as a record because that
          is what it is, and it opens the chart it belongs to. */}
      <div data-section="kundli" className="reveal gutter pt-1.5">
        <button
          onClick={() => go("kundli")}
          className="w-full rounded-2xl surface p-2.5 text-left transition-colors hover:bg-[rgba(242,107,15,0.04)]"
        >
          <div className="flex items-center gap-3">
            <DeityPortrait
              src="/user-rishi.webp"
              alt="Rishi"
              fallback={<IconGanesha size={44} className="text-[var(--bhagwa-deep)]" strokeWidth={1.3} />}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-[19px] leading-tight text-ink">{name}</span>
                {/* A vrat changes what someone does today, so it keeps the
                    accent instead of joining the muted run. */}
                {vratName && (
                  <span
                    className="shrink-0 rounded-[4px] px-1.5 py-0.5 text-[10px] text-white"
                    style={{ background: "var(--bhagwa)" }}
                  >
                    {vratName}
                  </span>
                )}
              </div>
              <div className="mt-1 truncate text-[12.5px] text-ink">{rashi}</div>
              {profile?.nakshatra && (
                <div className="mt-0.5 truncate text-[11px] text-muted">{profile.nakshatra} nakshatra</div>
              )}
            </div>
            <CaretRight size={16} className="shrink-0 text-muted" />
          </div>

          {birthFields.length > 0 && (
            <div
              className="mt-2.5 grid gap-2 border-t pt-2.5"
              style={{ borderColor: "var(--line)", gridTemplateColumns: `repeat(${birthFields.length}, minmax(0, 1fr))` }}
            >
              {birthFields.map((f) => (
                <div key={f.label} className="min-w-0" title={f.title}>
                  <div className="eyebrow text-muted">{f.label}</div>
                  <div className="mt-0.5 truncate text-[12px] tnum text-ink">{f.value}</div>
                </div>
              ))}
            </div>
          )}
        </button>
      </div>

      {/* Grouped category bands — deep jewel headers over tool trays. */}
      <div className="reveal gutter pt-3 lg:col-span-2">
        <HomeBands bands={bands} />
      </div>

      {/* Old open section shelves — superseded by the bands above. */}
      {false && SECTIONS.map((sec) => (
        <Fragment key={sec.title}>
        <div data-section={sec.tab} className="gutter pt-1.5">
          <section className="home-shelf px-1 pt-1">
            <div className="home-shelf-heading">
              <h3 className="home-shelf-title">{sec.title}</h3>
              <button
                onClick={() => go("category", { id: sec.tab })}
                className="home-shelf-link flex items-center gap-0.5 text-[11px] text-ink"
              >
                See all <CaretRight size={11} weight="bold" />
              </button>
            </div>
            <div className="home-shelf-grid">
              {/* Live Darshan happens to be fourth in its group, so slice(0, 3)
                  already drops it, but that is positional luck. Filtering on
                  IOS_HIDDEN means reordering the nav map cannot put it back. */}
              {sec.blocks.filter((b) => !(ios && IOS_HIDDEN.has(b.to))).map((b) => (
                <button
                  key={b.label}
                  onClick={() => go(b.to, b.params)}
                  className={cx("home-block", sec.layout === "row" && "home-block-row")}
                >
                  {b.art ? (
                    <DevotionalIllustration name={b.art} alt="" className="home-block-art h-12 w-12 shrink-0 lg:h-14 lg:w-14" />
                  ) : (
                    <Iconify icon={b.icon} className="shrink-0 text-[var(--icon-ink)] h-[22px] w-[22px] lg:h-[24px] lg:w-[24px]" />
                  )}
                  <span
                    className={cx(
                      "home-block-label text-[11px] leading-tight text-ink lg:text-[13px]",
                      sec.layout === "row" ? "truncate" : "text-center"
                    )}
                  >
                    {b.label}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Live darshan carousel, directly under Devotion. Deep jewel grounds
            with white type — the one dark run on an otherwise white screen, so
            it reads as a window into a temple rather than another card. The
            palette is set here rather than taken from the temple records:
            those tints are near-black greys and go muddy at this size. */}
        {sec.tab === "devotion" && temples.length > 0 && (
          <div className="gutter pt-1.5 lg:hidden">
            <section className="px-1 pt-1">
              <div className="mb-2.5 flex items-end justify-between">
                <h3 className="section-title">Live Darshan</h3>
                <button
                  onClick={() => go("temple")}
                  className="flex items-center gap-1 text-[11px] text-ink"
                >
                  See all <CaretRight size={12} className="shrink-0" />
                </button>
              </div>
              <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 no-scrollbar">
                {temples.slice(0, 6).map((t, i) => {
                  const [from, to] = DARSHAN_TINTS[i % DARSHAN_TINTS.length];
                  return (
                    <button
                      key={t.id}
                      onClick={() => go("temple")}
                      className="relative h-[112px] w-[172px] shrink-0 overflow-hidden rounded-xl text-left"
                      style={{ background: `linear-gradient(152deg, ${from}, ${to})` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img loading="lazy" src={darshanThumb(t.videoId)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      {/* scrim so the name holds against the lighter top stop */}
                      <span
                        className="pointer-events-none absolute inset-0"
                        style={{ background: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0) 58%)" }}
                      />
                      {/* everyone in this rail was proven live minutes ago */}
                      <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-[3px] px-1.5 py-[2px] text-[9px] font-medium text-white" style={{ background: "#E11900" }}>
                        <span className="h-1 w-1 rounded-full bg-white" />
                        Live
                      </span>
                      <span className="absolute inset-x-0 bottom-0 p-2.5">
                        <span className="block truncate text-[12.5px] font-medium text-white">{t.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-white/75">
                          {t.deity}, {t.location}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
        </Fragment>
      ))}

      {/* next festival — real dates from backend */}
      {nextFestival && (
        <div className="reveal gutter pt-6">
          <button onClick={() => go("festivals")} className="flex w-full items-center gap-3 overflow-hidden rounded-2xl surface p-3 text-left">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl" style={{ background: "linear-gradient(160deg, rgba(255,217,204,0.7), rgba(206,185,118,0.25))", border: "1px solid var(--line-gold)" }}>
              <IconLotus size={25} className="text-[var(--amber-deep)]" />
            </div>
            <div className="flex-1">
              <div className="eyebrow text-muted">
                {formatDate(new Date(nextFestival.date + "T00:00:00"), { day: "numeric", month: "long" }, uiLang)}
              </div>
              <div className="font-display text-[15.5px] text-ink">{nextFestival.name}</div>
              <div className="text-[11px] text-muted">
                {nextFestival.muhurat || nextFestival.about || "See how to do the puja"}
              </div>
            </div>
            <CaretRight size={16} className="text-muted" />
          </button>
        </div>
      )}

      {/* daily horoscope — inline on mobile; on desktop it lives in the right
          column, so this copy is hidden there. */}
      <div className="reveal gutter pt-6 lg:hidden">{horoCard}</div>

      {/* Community: one tappable card, three devotees' deity avatars */}
      <div className="reveal gutter pt-6 lg:col-span-2" data-i18n-new>
        <button
          onClick={() => { haptic(6); go("community"); }}
          className="flex w-full items-center gap-3 rounded-2xl surface p-3 text-left"
        >
          <span className="flex shrink-0 items-center">
            {[["krishna", "#E8F1FB"], ["shiva", "#ECEAF8"], ["durga", "#FDEBE3"]].map(([d, tint], i) => (
              <span
                key={d}
                className="relative block h-11 w-11 overflow-hidden rounded-full"
                style={{ background: tint, marginLeft: i ? -12 : 0, boxShadow: "0 0 0 2px #fff" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/spot/deity-${d}.webp`} alt="" className="absolute left-1/2 top-[8%] w-[112%] max-w-none -translate-x-1/2" />
              </span>
            ))}
          </span>
          <span className="flex-1 font-display text-[15.5px] text-ink">Community</span>
          <CaretRight size={16} className="text-ink" />
        </button>
      </div>

      {/* The Hidden Sacred — lesser-known temples, state by state */}
      <div className="reveal pt-7 lg:col-span-2">
        <section>
          <div className="mb-2.5 flex items-end justify-between gutter">
            <div className="min-w-0">
              <h3 className="section-title">{lang === "hi" ? "छिपे हुए तीर्थ" : "The Hidden Sacred"}</h3>
            </div>
            <button onClick={() => go("sacred")} className="flex shrink-0 items-center gap-1 text-[11px] text-ink">
              {lang === "hi" ? "सभी देखें" : "See all"} <CaretRight size={12} className="shrink-0" />
            </button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto px-[var(--gutter)] pb-1 no-scrollbar">
            {SACRED_STATES.map((st, i) => (
              <StateCard key={st.id} s={st} i={i} wide onOpen={() => go("sacred", { state: st.id })} />
            ))}
          </div>
        </section>
      </div>

      {/* library — in the same panel form as every other section */}
      {library.length > 0 && (
        <div data-section="library" className="reveal gutter pt-7 lg:col-span-2">
          <section className="px-1 pt-1">
            <div className="mb-2.5 flex items-end justify-between">
              <h3 className="section-title">Spiritual Library</h3>
              <button
                onClick={() => go("library")}
                className="flex items-center gap-1 text-[11px] text-ink"
              >
                Explore all <CaretRight size={12} className="shrink-0" />
              </button>
            </div>
            <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 no-scrollbar">
              {library.slice(0, 4).map((l) => (
                <button
                  key={l.id}
                  onClick={() => go("library")}
                  className="w-[136px] shrink-0 rounded-xl text-left"
                >
                  {/* The picture is inset from the card's edges, and the read
                      time is a chip straddling its lower edge — a label on the
                      image rather than another line of text under it. */}
                  <div className="relative">
                    {l.image ? (
                      <LibraryImage src={l.image} tint={l.tint} className="h-[104px] w-full rounded-lg" />
                    ) : (
                      <div className="h-[58px] w-full rounded-lg" style={{ background: `${l.tint}3a` }} />
                    )}
                    <span
                      className="absolute bottom-0 right-1.5 translate-y-1/2 whitespace-nowrap rounded-[3px] px-1.5 py-[1.5px] text-[8.5px] tnum text-ink"
                      style={{ background: "var(--surface)", border: "1px solid var(--line-strong)" }}
                    >
                      {l.read} read
                    </span>
                  </div>
                  <div className="px-1 pb-0.5 pt-4">
                    {/* two lines reserved so the cards stay the same height
                        across the row whether the title wraps or not */}
                    <div className="line-clamp-2 min-h-[2.3em] text-[11px] font-medium leading-tight text-ink">
                      {l.title}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* the closing landscape — from darkness, lead me to light */}
      <div className="pt-6 lg:col-span-2">
        <HomeHorizon />
      </div>

      </div>{/* /main feed */}

      {/* Right column — desktop only. Ask the AI Jyotishi over Live Darshan. */}
      <aside className="hidden lg:flex lg:w-[320px] lg:shrink-0 lg:flex-col lg:gap-3 lg:pt-2">
        {horoCard}
        {darshanVertical}
      </aside>

      </div>{/* /feed row */}
    </div>
  );
}
