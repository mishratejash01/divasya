"use client";
/* eslint-disable @next/next/no-img-element */

// Home, as approved in design-preview/home2.html (+ home2.css, home2.js).
// The navbar (menu, wordmark, wallet, bell, search, text tabs), the day as an
// endless ticker, who this is, the featured banners, Set my mood, Today's
// message, today's horoscope, Free Kundli, the category bands (Festivals after
// Panchang, the Community preview after its band, Store picks after the
// Store), the footer, and the ghat at the close. Every piece reads real data;
// a piece with nothing to show is left out rather than filled in.

import { useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { CaretRight, ChatCircle, Heart, Image as ImageIcon, MagnifyingGlass, Repeat, ShareNetwork, Wallet } from "@phosphor-icons/react";
import { useApp, type ScreenName } from "../app-context";
import { Iconify } from "../iconify";
import { HomeHorizon } from "../home-horizon";
import { HomeMood } from "../home-mood";
import { ScreenParked } from "../reveal-text";
import { cx } from "../ui";
import { authToken, signOf } from "../account/shared";
import { homeFonts } from "../fonts/home";
import { usePanchang } from "@/lib/use-panchang";
import { chogWord, tithiLong, vratWord } from "../panchang/core";
import { TITHIS } from "@/lib/i18n/vocab";
import { once, showFestivalToday } from "@/lib/feel";
import { festivalToday, localDay } from "@/lib/feel-moments";
import { useCatalog, getUpcomingFestivals, getShlokaOfDay, getDailyHoroscope, type Festival, type Shloka } from "@/lib/catalog";
import { rashiLabel } from "@/lib/astro";
import { isIosApp } from "@/lib/platform";
import { formatDate } from "@/lib/i18n/dates";
import { getProducts, money, useShop, type Product } from "@/lib/shop";
import { api, readHidden } from "@/lib/community-client";
import { deityArt, timeAgo, TOPICS, type FeedPage, type FeedPost } from "@/lib/community";
import { usePremiumAccess } from "@/lib/premium-client";
import { shareToWhatsApp } from "@/lib/share";
import s from "./home.module.css";

let firedOnce = false;

type Params = Record<string, unknown>;

/* ---------------------------------------------------------------- bands */
// A band on Home shows only tools that have art of their own, at most seven,
// then More, which opens the band's category page (components/screens/category)
// with every tool of the band. `s` evens out each piece's visual size in its
// tile (measured from each file's own bounds, as in the preview).
type Tool = { name: string; art: string; s: number; to: ScreenName; params?: Params; tag?: "Live" | "Coming soon" };
type Band = { id: string; cat: string; title: string; color: string; tint: string; art: string; tools: Tool[] };

const BANDS: Band[] = [
  {
    id: "panchang", cat: "panchang", title: "Panchang and Auspicious Times", color: "#0F4F49", tint: "#E2F0EE", art: "/home/quick/panchang.webp",
    tools: [
      { name: "Panchang", art: "/home/tools/panchang.webp", s: 1.05, to: "panchang" },
      { name: "Good Day Finder", art: "/home/tools/muhurat.png", s: 1.08, to: "muhurta" },
      { name: "Festivals", art: "/home/tools/festivals.webp", s: 1.03, to: "festivals" },
    ],
  },
  {
    id: "astro", cat: "astro", title: "Astrology and Horoscope", color: "#153C6B", tint: "#E4ECF7", art: "/home/quick/ai.webp",
    tools: [
      { name: "My Kundli", art: "/home/tools/my-kundli.webp", s: 1.08, to: "kundli" },
      // the person's own sign art replaces this at render
      { name: "Horoscope", art: "/rashi/simha.webp", s: 0.92, to: "rashifal" },
      { name: "AI Jyotishi", art: "/home/tools/ai-jyotishi.webp", s: 1, to: "ai", params: { mode: "jyotishi" } },
      { name: "Talk to an Astrologer", art: "/home/tools/talk-jyotishi.webp", s: 1.05, to: "consult", tag: "Coming soon" },
    ],
  },
  {
    id: "devotion", cat: "devotion", title: "Devotion and Puja", color: "#5B2160", tint: "#F3E6F3", art: "/spot/deity-durga.webp",
    tools: [
      { name: "My Mandir", art: "/home/tools/my-mandir.webp", s: 1.03, to: "mandir" },
      { name: "Mala Jaap", art: "/home/tools/mala-jaap.webp", s: 1.05, to: "mala" },
      { name: "Online Puja", art: "/home/tools/online-puja.webp", s: 1.1, to: "puja" },
      { name: "Chadhava", art: "/mandir/flowers/marigold.webp", s: 0.9, to: "puja", params: { tab: "chadhava" } },
      { name: "Live Darshan", art: "/home/tools/darshan.webp", s: 0.98, to: "temple", tag: "Live" },
      { name: "Journeys", art: "/spot/journeys.webp", s: 1.08, to: "journeys" },
      { name: "Sacred Shrines", art: "/temples/kedarnath-art.webp", s: 0.95, to: "sites" },
    ],
  },
  {
    id: "guides", cat: "tools", title: "Guides and Wisdom", color: "#1F5135", tint: "#E5F1E8", art: "/home/trust/tradition.webp",
    tools: [
      { name: "Gita Wisdom", art: "/guides/gita-pair.webp", s: 0.93, to: "gita" },
      { name: "Today's message", art: "/guides/sandesh.webp", s: 1.2, to: "sandesh" },
      { name: "Spiritual Library", art: "/guides/library.webp", s: 1.1, to: "library" },
      { name: "Vastu", art: "/guides/vastu.webp", s: 1, to: "vastu" },
      { name: "Soul Journal", art: "/spot/journal.webp", s: 1, to: "journal" },
      { name: "Reminders", art: "/spot/reminders.webp", s: 1.1, to: "reminders" },
    ],
  },
  {
    // one tool with art of its own: the band shows only its top, which opens the menu
    id: "community", cat: "community", title: "Community and Rewards", color: "#7A1D2E", tint: "#F6E4E7", art: "/spot/punya.webp",
    tools: [{ name: "Refer and earn", art: "/spot/punya.webp", s: 1, to: "refer" }],
  },
  {
    id: "store", cat: "store", title: "The Store", color: "#8A3B08", tint: "#FBEADB", art: "/home/quick/mala.webp",
    tools: [
      { name: "Everything", art: "/home/tools/store.webp", s: 1, to: "shop" },
      { name: "Rudraksha", art: "/home/tools/rudraksha.png", s: 1.08, to: "shop", params: { cat: "rudraksha" } },
      { name: "Malas", art: "/mala/tulsi.webp", s: 0.93, to: "shop", params: { cat: "malas" } },
      { name: "My Orders", art: "/home/tools/my-orders.png", s: 1, to: "orders" },
    ],
  },
];

/* ---------------------------------------------------------------- helpers */
/** "Shukla Chaturdashi" (the engine's tithiDisplay) to the lunar day number 1 to 30. */
function tithiNum(display: string | undefined): number | null {
  if (!display) return null;
  const [paksha, ...rest] = display.split(" ");
  const name = rest.join(" ");
  if (name === "Purnima") return 15;
  if (name === "Amavasya") return 30;
  const i = TITHIS.indexOf(name);
  if (i < 0 || i > 13) return null;
  return paksha === "Krishna" ? 16 + i : 1 + i;
}

/** "06:40" to "6:40 AM". */
function clock(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

/** "Bhagavad Gita 2.47" to "Bhagavad Gita, chapter 2, verse 47". */
function sourceLine(src: string): string {
  const m = /^(.*?)\s+(\d+)\.(\d+)$/.exec(src.trim());
  return m ? `${m[1]}, chapter ${m[2]}, verse ${m[3]}` : src;
}

// Festival art by name, as the Festivals screen matches it.
const FEST_ART: [RegExp, string][] = [
  [/sankranti|pongal|lohri|chhath|surya|ratha saptami/, "surya"],
  [/shiv|pradosh|sawan|shravan/, "shiva"],
  [/holi|radha/, "radhakrishna"],
  [/janmashtami|krishna|govardhan/, "krishna"],
  [/navratri|navaratri|durga|dussehra|vijaya|kali|teej|karwa|karva/, "durga"],
  [/ram navami|ramnavami|rama/, "ram"],
  [/vasant|basant|saraswati/, "saraswati"],
  [/diwali|deepavali|dhanteras|lakshmi|laxmi|akshaya|sharad purnima/, "lakshmi"],
  [/ganesh|vinayak|chaturthi/, "ganesha"],
  [/hanuman/, "hanuman"],
  [/ekadashi|vishnu|narasimha|vaman/, "vishnu"],
  [/shani/, "shani"],
  [/skanda|kartik|murugan/, "kartikeya"],
];
function festArt(f: Festival): string {
  const n = (f.name ?? "").toLowerCase();
  for (const [re, id] of FEST_ART) if (re.test(n)) return `/spot/deity-${id}.webp`;
  return "/spot/festivals.webp";
}

const COMMUNITY_FALLBACK = ["/temples/photos/jagannath.webp", "/temples/photos/kashi.webp", "/temples/photos/kedarnath.webp"];

/* ---------------------------------------------------------------- screen */
export function HomeScreen() {
  const { go, haptic, sendPush, profile, lang, user, uiLang } = useApp();
  const ios = isIosApp();   // see the note in app-shell Screen()
  const parked = useContext(ScreenParked);
  const scrollRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const festRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const pl = lang === "hi" ? "hi" : "en";
  const tap = (to: ScreenName, params?: Params) => { haptic(6); go(to, params); };

  /* ── who this is ── */
  const isGuest = !user;
  const name = profile?.name || (isGuest ? "Namaste" : "Devotee");
  const sign = signOf(profile);
  const rashi = profile ? rashiLabel(profile) : "";

  /* ── the wallet: the real balance from the ledger, as Account shows it ── */
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    let on = true;
    if (!user) { setBalance(null); return; }
    (async () => {
      try {
        const token = await authToken();
        if (!token) return;
        const r = await fetch("/api/wallet/summary", { headers: { Authorization: `Bearer ${token}` } });
        if (r.ok && on) setBalance(((await r.json()) as { balance: number }).balance);
      } catch { /* the chip shows the wallet without a number */ }
    })();
    return () => { on = false; };
  }, [user]);

  /* ── the day: live panchang, refreshed by the hook ── */
  const { panchang: pg } = usePanchang();
  const chog = pg?.active ?? null;
  const chogName = chog ? chogWord(chog.name, pl) : "";
  const vratName = vratWord(pg?.vrat, pl);
  const tNum = tithiNum(pg?.tithiDisplay);
  const ticker = ([
    ["tithi", "Lunar day", tNum ? tithiLong(tNum, pl) : pg?.tithiDisplay],
    ["nakshatra", "Birth star", pg?.nakshatra],
    ["choghadiya", "Day period", chog ? `${chogName} until ${chog.to}` : null],
    ["sunrise", "Sunrise", pg?.sunrise],
    ["sunset", "Sunset", pg?.sunset],
    ["rahu-kaal", "Shadow time", pg?.rahuKaal],
    ["vrat", "Fast", vratName],
  ] as [string, string, string | null | undefined][]).filter(([, , v]) => v) as [string, string, string][];

  // re-render each minute so time-bound lines stay current
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // the day's period, once per session, as a push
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

  const ring = () => {
    haptic(6);
    if (!chog) return;
    sendPush({
      title: chog.good ? `${chogName} period is on, an auspicious time` : `${chogName} period is on`,
      body: `Until ${chog.to}.${vratName ? ` Today: ${vratName}.` : ""}`,
      tone: "auspicious",
    });
  };

  /* ── content ── */
  const festivals = useCatalog<Festival[]>(() => getUpcomingFestivals(4), []);
  // a festival today: "Shubh <Festival>" with its art and falling marigold, once a day
  useEffect(() => {
    const today = localDay();
    const f = festivalToday(festivals, today);
    if (!f) return;
    const t = window.setTimeout(() => {
      if (once("festival", user?.id ?? "guest", today, f.id)) showFestivalToday({ name: f.name, art: festArt(f) });
    }, 900);
    return () => window.clearTimeout(t);
  }, [festivals, user?.id]);
  const [shloka, setShloka] = useState<Shloka | null>(null);
  useEffect(() => { let on = true; getShlokaOfDay().then((v) => on && setShloka(v)).catch(() => {}); return () => { on = false; }; }, []);
  const [horoscope, setHoroscope] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    setHoroscope(null);
    if (!rashi) return;
    // in the reader's language: a language switch fetches that language's reading
    getDailyHoroscope(rashi.split(" ")[0], uiLang).then((h) => on && setHoroscope(h || null)).catch(() => {});
    return () => { on = false; };
  }, [rashi, uiLang]);

  const report = usePremiumAccess("kundli_complete");
  const reportPrice = report.visible && report.locked && report.price ? report.price : null;

  const products = useShop<Product[]>(getProducts, []);
  const picks = [...products]
    .filter((p) => p.images?.length)
    .sort((a, b) => Number(b.is_bestseller) - Number(a.is_bestseller) || a.sort - b.sort)
    .slice(0, 4);

  // the two latest posts, for the Community preview (hidden when there are none)
  const [posts, setPosts] = useState<FeedPost[]>([]);
  useEffect(() => {
    let on = true;
    void api<FeedPage>("/api/community/feed").then((r) => {
      if (!on || !r.ok) return;
      const hidden = new Set(readHidden());
      const seen = new Set<string>();
      const list: FeedPost[] = [];
      for (const it of r.data.items) {
        if (seen.has(it.post.id) || hidden.has(it.post.id)) continue;
        seen.add(it.post.id);
        list.push(it.post);
      }
      setPosts(list);
    });
    return () => { on = false; };
  }, [user]);
  const shownPosts = posts.slice(0, 2);
  const feedPhotos = posts.flatMap((p) => p.images).slice(0, 3);
  const fanPhotos = feedPhotos.length === 3 ? feedPhotos : COMMUNITY_FALLBACK;

  const like = async (p: FeedPost) => {
    if (!user) { haptic("light"); go("signin"); return; }
    haptic(8);
    const on = !p.likedByMe;
    setPosts((list) => list.map((x) => (x.id === p.id ? { ...x, likedByMe: on } : x)));
    const r = await api("/api/community/like", { method: on ? "POST" : "DELETE", body: { postId: p.id } });
    if (!r.ok) setPosts((list) => list.map((x) => (x.id === p.id ? { ...x, likedByMe: !on } : x)));
  };

  /* ── the banners ── */
  const next = festivals[0];
  const nextDate = next ? new Date(next.date + "T00:00:00") : null;
  const festName = (f: Festival) => (lang === "hi" ? f.name_hi || f.name : f.name);
  const banners: { id: string; tone: string; art?: string; photos?: string[]; tag?: string; title: string; cta: string; cap: string; open: () => void }[] = [
    ...(reportPrice ? [{ id: "kundli", tone: s.lilac, art: "/home/tools/my-kundli.webp", title: "Your Complete Kundli report", cta: `Get it for ₹${reportPrice}`, cap: s.violet, open: () => tap("kundli") }] : []),
    { id: "refer", tone: s.maroon, art: "/spot/punya.webp", title: "Invite friends and earn Punya", cta: "Invite and earn", cap: s.white, open: () => tap("refer") },
    { id: "community", tone: s.teal, photos: fanPhotos, title: "Share your darshan with the Community", cta: "Open Community", cap: s.white, open: () => tap("community") },
    ...(next && nextDate ? [{
      id: "festival", tone: s.night, art: "/spot/festivals.webp",
      tag: formatDate(nextDate, { day: "numeric", month: "long" }, uiLang, "en-GB"),
      title: `${festName(next)} is coming`, cta: "How it is kept", cap: s.white, open: () => tap("festivals"),
    }] : []),
  ];
  const [at, setAt] = useState(0);
  const touched = useRef(0);
  const step = () => { const r = railRef.current; return r?.firstElementChild ? (r.firstElementChild as HTMLElement).offsetWidth + 12 : 1; };
  const goTo = (i: number) => railRef.current?.scrollTo({ left: i * step(), behavior: "smooth" });
  useEffect(() => {
    if (parked || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      const r = railRef.current;
      if (!r || document.hidden || Date.now() - touched.current < 8000) return;
      const n = r.childElementCount;
      if (n < 2) return;
      goTo((Math.round(r.scrollLeft / step()) + 1) % n);
    }, 5000);
    return () => clearInterval(id);
  }, [parked]);

  /* ── the tabs ── */
  const toFestivals = () => {
    const sc = scrollRef.current, el = festRef.current;
    if (!sc || !el) { go("festivals"); return; }
    sc.scrollTo({ top: Math.max(0, el.offsetTop - (navRef.current?.offsetHeight ?? 0) - 16), behavior: "smooth" });
  };
  const TABS: { label: string; open: () => void }[] = [
    { label: "My Kundli", open: () => go("kundli") },
    { label: "Astro", open: () => go("category", { id: "astro" }) },
    { label: "Devotion", open: () => go("category", { id: "devotion" }) },
    { label: "Festivals", open: toFestivals },
    { label: "Store", open: () => go("category", { id: "store" }) },
    { label: "Guides", open: () => go("category", { id: "tools" }) },
    { label: "Library", open: () => go("library") },
    { label: "More", open: () => go("menu") },
  ];

  /* ── the birth record ── */
  const born = [
    profile?.dob && { k: "Date of birth", v: formatDate(new Date(profile.dob + "T00:00:00"), { day: "numeric", month: "long", year: "numeric" }, uiLang, "en-GB") },
    profile?.tob && { k: "Time", v: clock(profile.tob) },
    profile?.birthplace && { k: "Place", v: profile.birthplace.split(",")[0].trim(), title: profile.birthplace },
  ].filter(Boolean) as { k: string; v: string; title?: string }[];
  const bornCols = born.length === 3 ? "1.25fr .8fr 1fr" : `repeat(${born.length}, minmax(0, 1fr))`;

  /* ── today's message ── */
  const meaning = shloka ? (lang === "hi" ? shloka.meaning_hi ?? shloka.meaning : shloka.meaning) : "";
  const verseSource = shloka?.source ? (lang === "hi" ? shloka.source : sourceLine(shloka.source)) : "";
  const shareVerse = () => {
    if (!shloka) return;
    haptic("light");
    shareToWhatsApp([`Today's message`, shloka.deva, `"${meaning}"${verseSource ? `\n${verseSource}` : ""}`].filter(Boolean).join("\n\n"));
  };

  /* ── a band ── */
  const leaf = (d: Date, big?: boolean) => (
    <span className={cx(s.leaf, big && s.big)}>
      <small>{formatDate(d, { weekday: "long" }, uiLang, "en-GB")}</small>
      <b>{d.getDate()}</b>
      <span>{formatDate(d, { month: "long" }, uiLang, "en-GB")}</span>
    </span>
  );
  const band = (b: Band) => {
    const shown = b.tools
      .filter((t) => !(ios && t.to === "temple"))
      .map((t) => (t.name === "Horoscope" && sign.art ? { ...t, art: sign.art } : t))
      .slice(0, 7);
    const tray = shown.length >= 2;
    const style = { "--band": b.color, "--tint": b.tint } as CSSProperties;
    return (
      <article className={cx(s.band, !tray && s.solo)} style={style}>
        <button className={s.bandTop} onClick={() => tap("category", { id: b.cat })} aria-label={`All of ${b.title}`}>
          <h2>{b.title}</h2>
          <img src={b.art} alt="" />
        </button>
        {tray && (
          <div className={cx(s.tools, shown.length === 4 && s.five)}>
            <i className={s.toran} />
            {shown.map((t) => (
              <button key={t.name} className={s.tool} onClick={() => tap(t.to, t.params)}>
                <i><img src={t.art} alt="" style={{ "--s": t.s } as CSSProperties} /></i>
                <b>{t.name}</b>
                {t.tag && <em className={t.tag === "Live" ? s.live : s.soon}>{t.tag}</em>}
              </button>
            ))}
            <button className={cx(s.tool, s.moreTile)} onClick={() => tap("category", { id: b.cat })}>
              <i><CaretRight size={30} weight="bold" /></i>
              <b>More</b>
            </button>
          </div>
        )}
      </article>
    );
  };
  const B = (id: string) => BANDS.find((b) => b.id === id)!;

  return (
    <div
      ref={scrollRef}
      className={cx("home-screen h-full overflow-y-auto no-scrollbar screen-bottom", s.root, homeFonts, parked && s.parked)}
      data-i18n-new
    >
      <div className={s.col}>
        {/* the navbar: menu, wordmark, wallet, bell; search; the text tabs */}
        <header ref={navRef} className={s.nav}>
          <div className={s.bar}>
            <button className={s.ic} onClick={() => tap("menu")} aria-label="Menu">
              <Iconify icon="solar:hamburger-menu-linear" width={26} height={26} />
            </button>
            <button className={s.wordBtn} onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Divasya">
              <span className={s.word} role="img" aria-label="Divasya" />
            </button>
            <button className={s.wallet} onClick={() => tap("wallet")} aria-label="Wallet">
              <Wallet size={19} />
              {balance !== null && <b translate="no">{money(balance)}</b>}
            </button>
            <button className={cx(s.ic, s.bell)} onClick={ring} aria-label="Notifications">
              <Iconify icon="solar:bell-linear" width={24} height={24} />
              {chog && <i />}
            </button>
          </div>
          <button className={s.search} onClick={() => tap("search")} aria-label="Search">
            <MagnifyingGlass size={20} />
            <span>Search Kundli, puja, verses and more</span>
          </button>
          <nav className={cx(s.tabs, "no-scrollbar")} aria-label="Categories">
            {TABS.map((t) => (
              <button key={t.label} className={s.tab} onClick={() => { haptic(6); t.open(); }}>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </header>

        {/* the day, as an endless ticker */}
        {ticker.length > 0 && (
          <div className={s.ticker} aria-label="Today's Panchang">
            <div className={s.track}>
              {[0, 1].map((rep) => (
                <span key={rep} className={s.run} aria-hidden={rep === 1 || undefined}>
                  {ticker.map(([slug, k, v]) => (
                    <span key={slug} className={cx(s.tk, slug === "rahu-kaal" && s.warn)}>
                      <img src={`/home/ticker/${slug}.webp`} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                      <span>{k}</span>
                      <b>{v}</b>
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* who this is, then the birth record (opens Your details) */}
        <section className={s.meSec}>
          <button className={s.card} onClick={() => tap(isGuest ? "signin" : "profile")}>
            <span className={s.who}>
              <img src="/user-rishi.webp" alt="" />
              <span className={s.id}>
                <span className={s.nm}>
                  <b translate="no">{name}</b>
                  {vratName && <em>{vratName}</em>}
                </span>
                {isGuest ? (
                  <span>Sign in to see your Moon sign and Birth star</span>
                ) : (
                  <>
                    {sign.en && <span>{sign.moon ? "Moon sign" : "Sun sign"}: <strong>{sign.en}</strong></span>}
                    {sign.star && <span>Birth star: <strong>{sign.star}</strong></span>}
                  </>
                )}
              </span>
              <CaretRight size={18} weight="bold" />
            </span>
            {born.length > 0 && (
              <span className={s.born} style={{ gridTemplateColumns: bornCols }}>
                {born.map((f) => (
                  <span key={f.k} title={f.title}><small>{f.k}</small><b>{f.v}</b></span>
                ))}
              </span>
            )}
          </button>
        </section>

        {/* the featured banners */}
        <section className={s.hero} aria-label="Featured">
          <div
            ref={railRef}
            className={cx(s.rail, "no-scrollbar")}
            onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / step()))}
            onPointerDown={() => { touched.current = Date.now(); }}
          >
            {banners.map((b) => (
              <article key={b.id} className={cx(s.ban, b.tone)} onClick={b.open} role="button">
                {b.photos ? (
                  <span className={s.fan}>{b.photos.map((p, i) => <img key={p + i} src={p} alt="" />)}</span>
                ) : (
                  <img src={b.art} alt="" />
                )}
                {b.tag && <span className={s.tag}>{b.tag}</span>}
                <h3>{b.title}</h3>
                <span className={cx(s.cap, b.cap)}>{b.cta}</span>
              </article>
            ))}
          </div>
          {banners.length > 1 && (
            <div className={s.dots}>
              {banners.map((b, i) => (
                <button key={b.id} aria-label={`Banner ${i + 1}`} className={cx(i === at && s.on)}
                  onClick={() => { touched.current = Date.now(); goTo(i); }} />
              ))}
            </div>
          )}
        </section>

        {/* How is your mind today? Set my mood opens into space */}
        <HomeMood />

        {/* Today's message: the Sandesh verse */}
        {shloka && (
          <section className={s.sec}>
            <div className={s.sh}>
              <h2>Today&apos;s message</h2>
              <button className={s.more} onClick={shareVerse} aria-label="Share today's message"><ShareNetwork size={20} /></button>
            </div>
            <figure className={s.verse}>
              {shloka.deva && <p className={s.sa} lang="sa" translate="no">{shloka.deva}</p>}
              {meaning && <blockquote className={cx(s.en, lang === "hi" && "font-deva")}>{meaning}</blockquote>}
              {verseSource && <figcaption>{verseSource}</figcaption>}
              <button className={cx(s.cap, s.kumkum)} onClick={() => tap("sandesh")}>Read today&apos;s message</button>
            </figure>
          </section>
        )}

        {/* today's horoscope, for the person's own sign */}
        {sign.en && (
          <section className={s.sec}>
            <div className={s.sh}><h2>Today&apos;s horoscope</h2></div>
            <button className={s.horo} onClick={() => tap("rashifal")}>
              {sign.art && <img src={sign.art} alt="" />}
              <span className={s.tx}>
                <b>{sign.en}</b>
                {horoscope && <span>{horoscope}</span>}
                <em>Read more<CaretRight size={13} weight="bold" /></em>
              </span>
            </button>
          </section>
        )}

        {/* Free Kundli, with the Complete report */}
        <section className={s.sec}>
          <div className={s.kundli}>
            <img src="/home/tools/my-kundli.webp" alt="" />
            <b>Free Kundli</b>
            <div className={s.row}>
              {reportPrice && (
                <button className={cx(s.cap, s.violet)} onClick={() => tap("kundli")}>Complete report for ₹{reportPrice}</button>
              )}
              <button className={s.link} onClick={() => tap("kundli")}>Open my Kundli<CaretRight size={14} weight="bold" /></button>
            </div>
          </div>
        </section>

        {/* the bands; Festivals follows Panchang */}
        <section className={s.sec}>{band(B("panchang"))}</section>

        {next && nextDate && (
          <section className={s.sec} ref={festRef}>
            <div className={s.sh}>
              <h2>Festivals</h2>
              <button className={s.more} onClick={() => tap("festivals")}>See all<CaretRight size={14} weight="bold" /></button>
            </div>
            <button className={s.fest} onClick={() => tap("festivals")}>
              {leaf(nextDate, true)}
              <span className={s.festBody}>
                <b>{festName(next)}</b>
                {(lang === "hi" ? next.about_hi || next.about : next.about) && <span>{lang === "hi" ? next.about_hi || next.about : next.about}</span>}
                <em>See how it is kept<CaretRight size={13} weight="bold" /></em>
              </span>
              <img src={festArt(next)} alt="" />
            </button>
            {festivals.length > 1 && (
              <ol className={s.fests}>
                {festivals.slice(1, 4).map((f) => (
                  <li key={f.id}>
                    <button onClick={() => tap("festivals")}>
                      {leaf(new Date(f.date + "T00:00:00"))}
                      <span className={s.n}>{festName(f)}</span>
                      <img src={festArt(f)} alt="" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        <section className={s.sec}>{band(B("astro"))}</section>
        <section className={s.sec}>{band(B("devotion"))}</section>
        <section className={s.sec}>{band(B("guides"))}</section>

        {/* Community: its band, then the two latest posts as the feed shows them */}
        <section className={s.sec}>
          {band(B("community"))}
          {shownPosts.length > 0 && (
            <>
              <div className={cx(s.sh, s.shSub)}>
                <h2>From the Community</h2>
                <button className={s.more} onClick={() => tap("community")}>Open<CaretRight size={14} weight="bold" /></button>
              </div>
              <button className={s.prompt} onClick={() => tap("community", { compose: true })}>
                <img src={deityArt(profile?.deity_id).src} alt="" />
                <span>Share a thought or a darshan</span>
                <ImageIcon size={22} />
              </button>
              {shownPosts.map((p) => {
                const art = deityArt(p.author.deity);
                const topic = TOPICS.find((t) => t.id === p.topic);
                const photos = p.images.slice(0, 4);
                const open = () => tap("community", { post: p.id });
                return (
                  <article key={p.id} className={s.post}>
                    <button className={s.postBy} onClick={open}>
                      <img src={art.src} alt="" style={{ background: art.tint }} />
                      <span>
                        <b translate="no">{p.mine ? "You" : p.author.name}</b>
                        <small>{timeAgo(p.createdAt)}{topic ? ` in ${topic.label}` : ""}</small>
                      </span>
                    </button>
                    {p.text && <button className={s.postText} onClick={open}>{p.text}</button>}
                    {photos.length > 0 && (
                      <button className={cx(s.photos, s[`n${photos.length}`])} onClick={open} aria-label="Open the post">
                        {photos.map((src, i) => <img key={src + i} src={src} alt="" loading="lazy" decoding="async" />)}
                      </button>
                    )}
                    <div className={s.acts}>
                      <button className={cx(p.likedByMe && s.liked)} onClick={() => like(p)} aria-pressed={p.likedByMe}>
                        <Heart size={22} weight={p.likedByMe ? "fill" : "regular"} /><span>{p.likedByMe ? "Liked" : "Like"}</span>
                      </button>
                      <button onClick={open}><ChatCircle size={22} /><span>Comment</span></button>
                      <button onClick={open}><Repeat size={22} /><span>Repost</span></button>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </section>

        {/* The Store: its band, then picks from the real catalogue */}
        <section className={s.sec}>
          {band(B("store"))}
          {picks.length > 0 && (
            <>
              <div className={cx(s.sh, s.shSub)}>
                <h2>Picked for you</h2>
                <button className={s.more} onClick={() => tap("shop")}>See all<CaretRight size={14} weight="bold" /></button>
              </div>
              <div className={s.grid}>
                {picks.map((p) => (
                  <button key={p.id} className={s.prod} onClick={() => tap("product", { slug: p.slug })}>
                    <span className={s.ph}>
                      {p.is_bestseller && <em>Bestseller</em>}
                      <img src={p.images[0]} alt="" loading="lazy" decoding="async" />
                    </span>
                    <b>{p.name}</b>
                    <span className={s.pr}>
                      <strong>{money(p.price)}</strong>
                      {p.mrp && p.mrp > p.price && <s>{money(p.mrp)}</s>}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* quiet footer */}
        <footer className={s.foot}>
          <img src="/brand/divasya-wordmark-ink.png" alt="Divasya" />
          <nav>
            <a href="https://divasya.life" target="_blank" rel="noopener noreferrer">About</a>
            <a href="/privacy">Privacy</a>
          </nav>
          <p>Made with devotion in India</p>
        </footer>

        {/* the close: the ghat at dawn, or under the moon at night */}
        <div className={s.hz}>
          <HomeHorizon />
        </div>
      </div>
    </div>
  );
}
