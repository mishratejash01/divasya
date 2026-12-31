"use client";

import { createPortal } from "react-dom";
import { portalRoot } from "./portal-root";
import { DesktopGate, useIsDesktop } from "./desktop-gate";
import { IconContext, CaretLeft } from "@phosphor-icons/react";
import { motion, AnimatePresence, useReducedMotion, MotionConfig } from "framer-motion";
import { useEffect, useLayoutEffect, useMemo, useState, useRef } from "react";
import { AppProvider, useApp, ScreenName, ScreenOverride, navIntent } from "./app-context";
import { BottomNav } from "./bottom-nav";
import { SideNav } from "./side-nav";
import { CategoryScreen } from "./screens/category";
import { IOS_HIDDEN } from "./nav-map";
import { isIosApp, useIsIosApp } from "@/lib/platform";
import { bell } from "@/lib/sound";
import wall from "./signin-wall.module.css";
import { screenHiddenByPremium, usePremiumSnapshot } from "@/lib/premium-client";
import { KIDS_ALLOWED, useKidsMode } from "@/lib/kids";
import { I18nDom } from "./i18n-dom";
import { PushToast } from "./push-toast";
import { FeelHost } from "./feel/feel-host";
import { MomentsWatcher } from "./feel/moments-watcher";
import { useFeelTaps } from "./feel/use-feel-taps";
import { OfflineGate } from "./offline-screen";
import { BrandWordmark, cx } from "./ui";
import { Iconify } from "./iconify";
import { InstantEntry, ScreenParked } from "./reveal-text";
import { Opening, OPENING_MS, openingReady, preloadOpening, openingPending, OpeningSplash } from "./opening";
import { ChandraLoader, PAGE_SWAP_MS, PAGE_HOLD_MS, preloadChandra } from "./chandra-loader";

import { HomeScreen } from "./screens/home";
import dynamic from "next/dynamic";

// Every screen except home loads as its own chunk, only when it is opened —
// nothing is fetched for a screen the person never visits. The app starts on
// a small download instead of all ~26 screens at once.
const SCREEN_LOADERS = {
  mala: () => import("./screens/mala"),
  mandir: () => import("./screens/mandir"),
  kundli: () => import("./screens/kundli"),
  shop: () => import("./screens/shop"),
  checkout: () => import("./screens/checkout"),
  menu: () => import("./screens/menu"),
  profile: () => import("./screens/profile"),
  orders: () => import("./screens/orders"),
  wallet: () => import("./screens/wallet"),
  journeys: () => import("./screens/journeys"),
  reminders: () => import("./screens/reminders"),
  journal: () => import("./screens/journal"),
  gita: () => import("./screens/gita"),
  paths: () => import("./screens/paths"),
  jyotishi: () => import("./screens/jyotishi"),
  consult: () => import("./screens/consult"),
  more: () => import("./screens/more"),
  content: () => import("./screens/content"),
  sacred: () => import("./screens/hidden-sacred"),
  vastu: () => import("./screens/vastu"),
  naamkaran: () => import("./screens/naamkaran"),
  devotion: () => import("./screens/devotion"),
  search: () => import("./screens/search"),
  panchang: () => import("./screens/panchang"),
  festivals: () => import("./screens/festivals"),
  library: () => import("./screens/library"),
  rashifal: () => import("./screens/rashifal"),
  transits: () => import("./screens/transits"),
  matching: () => import("./screens/match"),
  muhurta: () => import("./screens/muhurat"),
  calendar: () => import("./screens/calendar"),
  kids: () => import("./screens/kids"),
  sandesh: () => import("./screens/sandesh"),
  refer: () => import("./screens/refer"),
  feeldemo: () => import("./screens/feel-demo"),
  community: () => import("./screens/community"),
  sites: () => import("./screens/sacred-sites"),
};

// while a chunk is still on its way: the plain page ground, no spinner
const ScreenWait = () => <div className="h-full w-full" style={{ background: "var(--bg-0)" }} />;

function lazyScreen<M>(load: () => Promise<M>, pick: (m: M) => React.ComponentType) {
  return dynamic(() => load().then(pick), { ssr: false, loading: ScreenWait });
}

const MalaScreen = lazyScreen(SCREEN_LOADERS.mala, (m) => m.MalaScreen);
const MandirScreen = lazyScreen(SCREEN_LOADERS.mandir, (m) => m.MandirScreen);
const KundliScreen = lazyScreen(SCREEN_LOADERS.kundli, (m) => m.KundliScreen);
const ShopScreen = lazyScreen(SCREEN_LOADERS.shop, (m) => m.ShopScreen);
const ProductScreen = lazyScreen(SCREEN_LOADERS.shop, (m) => m.ProductScreen);
const CartScreen = lazyScreen(SCREEN_LOADERS.shop, (m) => m.CartScreen);
const CheckoutScreen = lazyScreen(SCREEN_LOADERS.checkout, (m) => m.CheckoutScreen);
const MenuScreen = lazyScreen(SCREEN_LOADERS.menu, (m) => m.MenuScreen);
const ProfileScreen = lazyScreen(SCREEN_LOADERS.profile, (m) => m.ProfileScreen);
const OrdersScreen = lazyScreen(SCREEN_LOADERS.orders, (m) => m.OrdersScreen);
const WalletScreen = lazyScreen(SCREEN_LOADERS.wallet, (m) => m.WalletScreen);
const JourneysScreen = lazyScreen(SCREEN_LOADERS.journeys, (m) => m.JourneysScreen);
const RemindersScreen = lazyScreen(SCREEN_LOADERS.reminders, (m) => m.RemindersScreen);
const JournalScreen = lazyScreen(SCREEN_LOADERS.journal, (m) => m.JournalScreen);
const GitaScreen = lazyScreen(SCREEN_LOADERS.gita, (m) => m.GitaScreen);
const PathsScreen = lazyScreen(SCREEN_LOADERS.paths, (m) => m.PathsScreen);
const JyotishiScreen = lazyScreen(SCREEN_LOADERS.jyotishi, (m) => m.JyotishiScreen);
const ConsultScreen = lazyScreen(SCREEN_LOADERS.consult, (m) => m.ConsultScreen);
const ConsultChatScreen = lazyScreen(SCREEN_LOADERS.consult, (m) => m.ConsultChatScreen);
const MoreScreen = lazyScreen(SCREEN_LOADERS.more, (m) => m.MoreScreen);
const PanchangScreen = lazyScreen(SCREEN_LOADERS.panchang, (m) => m.PanchangScreen);
const FestivalsScreen = lazyScreen(SCREEN_LOADERS.festivals, (m) => m.FestivalsScreen);
const LibraryScreen = lazyScreen(SCREEN_LOADERS.library, (m) => m.LibraryScreen);
const SandeshScreen = lazyScreen(SCREEN_LOADERS.sandesh, (m) => m.SandeshScreen);
const ReferScreen = lazyScreen(SCREEN_LOADERS.refer, (m) => m.ReferScreen);
const FeelDemoScreen = lazyScreen(SCREEN_LOADERS.feeldemo, (m) => m.FeelDemoScreen);
const CommunityScreen = lazyScreen(SCREEN_LOADERS.community, (m) => m.CommunityScreen);
const HiddenSacredScreen = lazyScreen(SCREEN_LOADERS.sacred, (m) => m.HiddenSacredScreen);
const VastuScreen = lazyScreen(SCREEN_LOADERS.vastu, (m) => m.VastuScreen);
const NaamkaranScreen = lazyScreen(SCREEN_LOADERS.naamkaran, (m) => m.NaamkaranScreen);
const PujaScreen = lazyScreen(SCREEN_LOADERS.devotion, (m) => m.PujaScreen);
const TempleScreen = lazyScreen(SCREEN_LOADERS.devotion, (m) => m.TempleScreen);
const SearchScreen = lazyScreen(SCREEN_LOADERS.search, (m) => m.SearchScreen);
const RashifalScreen = lazyScreen(SCREEN_LOADERS.rashifal, (m) => m.RashifalScreen);
const TransitsScreen = lazyScreen(SCREEN_LOADERS.transits, (m) => m.TransitsScreen);
const MatchingScreen = lazyScreen(SCREEN_LOADERS.matching, (m) => m.MatchScreen);
const MuhurtaScreen = lazyScreen(SCREEN_LOADERS.muhurta, (m) => m.MuhuratScreen);
const CalendarScreen = lazyScreen(SCREEN_LOADERS.calendar, (m) => m.CalendarScreen);
const KidsScreen = lazyScreen(SCREEN_LOADERS.kids, (m) => m.KidsScreen);
const SacredSitesScreen = lazyScreen(SCREEN_LOADERS.sites, (m) => m.SacredSitesScreen);

import { LoginScreen } from "./screens/login";
import { OnboardingScreen } from "./screens/onboarding";

// The tab bar persists everywhere except the two full-screen rituals, which
// take over the viewport and carry their own exit. Previously this was an
// allow-list, so most screens dropped the bar and stranded the user with only
// a back button.
// chats are full-screen: the composer sits on the bottom edge, so the keyboard
// meets it directly instead of leaving the tab bar's gap behind
const HIDE_NAV: ScreenName[] = ["mala", "mandir", "signin", "consultChat"];
const NAMASTE_IMAGE = "https://res.cloudinary.com/oqfanico/image/upload/f_auto,q_auto/v1787393254/divasya/app/namaste-greeting.webp";

function localDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function Screen() {
  const { screen, user } = useApp();
  const kids = useKidsMode();
  // subscribe to premium state so a price change re-checks the backstop below
  usePremiumSnapshot();
  // isIosApp() is read straight through rather than via useIsIosApp(), whose
  // first paint reports false to stay hydration-safe. That one render was
  // enough to mount TempleScreen and let it call /api/darshan before the hook
  // corrected itself. It is safe here because Gate() renders <Splash/> until
  // auth resolves, so this component only ever renders on the client, long
  // after hydration.
  const ios = isIosApp();
  // Guests may roam everywhere except the account itself. Gating in this one
  // place keeps every screen component unchanged and unable to drift.
  if (!user && AUTH_REQUIRED.includes(screen.name)) return <SignInWall screen={screen.name} />;
  // The backstop for IOS_HIDDEN. Every link into Live Darshan is already gone
  // on iOS, but a session restored from before the change, or a route added
  // later without remembering this rule, would still land here. Refusing to
  // mount the screen means no entry point can reintroduce the feature.
  if (ios && IOS_HIDDEN.has(screen.name)) return <HomeScreen />;
  // The same backstop for a premium screen once it is priced: iOS may not
  // sell it (rule 3.1.1), so it is not offered there at all. Unpriced (how
  // every product ships) this is always false.
  if (screenHiddenByPremium(screen.name)) return <HomeScreen />;
  // Kids mode: only the kids corner and the two gentle rituals can open. Any
  // other route — a restored session, a stray link — lands in the kids corner.
  if (kids && !(KIDS_ALLOWED as readonly string[]).includes(screen.name)) return <KidsScreen />;
  switch (screen.name) {
    case "home": return <HomeScreen />;
    case "mala": return <MalaScreen />;
    case "mandir": return <MandirScreen />;
    case "kundli": return <KundliScreen />;
    case "shop": return <ShopScreen />;
    case "product": return <ProductScreen />;
    case "cart": return <CartScreen />;
    case "checkout": return <CheckoutScreen />;
    case "ai": return <JyotishiScreen />;
    case "consult": return <ConsultScreen />;
    case "consultChat": return <ConsultChatScreen />;
    case "menu": return <MenuScreen />;
    case "account": return <MoreScreen />;
    case "profile": return <ProfileScreen />;
    case "orders": return <OrdersScreen />;
    case "wallet": return <WalletScreen />;
    case "journeys": return <JourneysScreen />;
    case "reminders": return <RemindersScreen />;
    case "journal": return <JournalScreen />;
    case "gita": return <GitaScreen />;
    case "paths": return <PathsScreen />;
    case "category": return <CategoryScreen />;
    case "panchang": return <PanchangScreen />;
    case "festivals": return <FestivalsScreen />;
    case "library": return <LibraryScreen />;
    case "sacred": return <HiddenSacredScreen />;
    case "vastu": return <VastuScreen />;
    case "naamkaran": return <NaamkaranScreen />;
    case "puja": return <PujaScreen />;
    case "temple": return <TempleScreen />;
    case "sandesh": return <SandeshScreen />;
    case "refer": return <ReferScreen />;
    case "feeldemo": return <FeelDemoScreen />;
    case "community": return <CommunityScreen />;
    case "signin": return <LoginScreen />;
    case "search": return <SearchScreen />;
    case "rashifal": return <RashifalScreen />;
    case "transits": return <TransitsScreen />;
    case "matching": return <MatchingScreen />;
    case "muhurta": return <MuhurtaScreen />;
    case "calendar": return <CalendarScreen />;
    case "kids": return <KidsScreen />;
    case "sites": return <SacredSitesScreen />;
    default: return <HomeScreen />;
  }
}

/**
 * The desktop top bar. Haldi yellow to match the rail, so the two together frame
 * the app like brand chrome. Carries the Divasya wordmark on the left and the
 * account in the corner. It lives inside the main column, so when the rail blooms
 * open the bar shifts right along with the page. Desktop only — the phone screens
 * carry their own headers.
 */
function DeskTopBar() {
  const { go } = useApp();
  return (
    <header
      className="hidden h-14 shrink-0 items-center justify-between px-5 lg:flex"
      style={{ background: "var(--bar-yellow)", borderBottom: "1px solid rgba(0,0,0,0.10)" }}
    >
      <button onClick={() => go("home")} className="text-left" aria-label="Divasya — Home">
        <BrandWordmark height={26} tone="ink" priority />
      </button>
      <div className="flex items-center gap-2">
      <button
        onClick={() => go("search")}
        title="Search"
        aria-label="Search features"
        className="grid h-9 w-9 place-items-center rounded-full transition-opacity hover:opacity-80"
      >
        <Iconify icon="solar:magnifer-linear" width={23} height={23} className="text-[var(--icon-ink)]" />
      </button>
      {/* Account lives here now — the user-circle mark, not an avatar. */}
      <button
        onClick={() => go("account")}
        title="Account"
        aria-label="Account"
        className="grid h-9 w-9 place-items-center rounded-full transition-opacity hover:opacity-80"
      >
        <Iconify icon="solar:user-circle-bold-duotone" width={27} height={27} className="text-[var(--icon-ink)]" />
      </button>
      </div>
    </header>
  );
}

function DailyNamastePopup() {
  const { screen, haptic, lang } = useApp();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (screen.name !== "home") {
      setVisible(false);
      return;
    }

    const today = localDateKey();
    try {
      if (localStorage.getItem("divasya:namaste-seen") === today) return;
    } catch {
      return;
    }

    const showTimer = window.setTimeout(() => {
      try { localStorage.setItem("divasya:namaste-seen", today); } catch {}
      setVisible(true);
      haptic(8);
    }, OPENING_MS + 900);

    // Full-screen greeting: appears just after the opening curtain lifts and
    // holds for about five seconds. A tap dismisses it early.
    const hideTimer = window.setTimeout(() => setVisible(false), OPENING_MS + 6200);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [screen.name, haptic]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="namaste-full"
          onClick={() => setVisible(false)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          aria-live="polite"
          role="dialog"
        >
          <motion.div
            className="namaste-full-imgwrap"
            initial={{ y: 26, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={NAMASTE_IMAGE} alt="" className="namaste-full-image" />
          </motion.div>
          <motion.div
            className="namaste-full-text"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            {lang === "hi" ? (
              <div className="namaste-full-deva">नमस्ते</div>
            ) : (
              <div className="font-serif namaste-full-word">Namaste</div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A quiet pill while the device has no internet. Saved content keeps
 *  working underneath it; this only names why live things are unavailable. */
function OfflineBanner() {
  const { lang } = useApp();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 z-40 flex justify-center px-4">
      <div
        className="rounded-full px-3.5 py-1.5 text-[11px] font-medium shadow-md"
        style={{ background: "#2A2118", color: "#FFF3DC", border: "1px solid #00000033" }}
      >
        {lang === "hi"
          ? "आप ऑफ़लाइन हैं। सहेजी गई सामग्री दिख रही है।"
          : "You are offline. Showing saved content."}
      </div>
    </div>
  );
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Resolves when every picture currently on screen inside `root` has loaded
 *  (or failed), or after `capMs` — whichever comes first. */
function imagesReady(root: HTMLElement | null, capMs: number): Promise<void> {
  if (!root) return Promise.resolve();
  const vh = window.innerHeight;
  const pending = Array.from(root.querySelectorAll("img")).filter((img) => {
    if (img.complete) return false;
    const r = img.getBoundingClientRect();
    return r.bottom > 0 && r.top < vh && r.width > 0;
  });
  if (pending.length === 0) return Promise.resolve();
  const all = Promise.all(
    pending.map((img) => new Promise<void>((res) => {
      img.addEventListener("load", () => res(), { once: true });
      img.addEventListener("error", () => res(), { once: true });
    }))
  ).then(() => undefined);
  return Promise.race([all, wait(capMs)]);
}

// Screens never kept alive in the background: each has something live that
// must stop the moment it is left — aarti audio and bells, the mala's chant
// timer, the Vastu camera and compass, a live darshan video, a payment, sign-in.
const NEVER_KEEP: ScreenName[] = ["mandir", "mala", "vastu", "temple", "checkout", "signin"];
const keepable = (name: ScreenName) => !NEVER_KEEP.includes(name);
// home plus the five most recently visited screens stay mounted
const KEEP_MAX = 6;
type KeptScreen = { key: string; screen: { name: ScreenName; params?: Record<string, unknown> }; seen: number };
let seenClock = 0;
/** Mark a screen as just shown. Kept screens never change places — moving a
 *  mounted screen in the DOM would reset its scroll — so recency is a stamp,
 *  and the least recently seen screen (never home) is the one let go. */
function remember(list: KeptScreen[], entry: Omit<KeptScreen, "seen">): KeptScreen[] {
  const seen = ++seenClock;
  const next = list.some((k) => k.key === entry.key)
    ? list.map((k) => (k.key === entry.key ? { ...k, seen } : k))
    : [...list, { ...entry, seen }];
  while (next.length > KEEP_MAX) {
    let oldest = -1;
    next.forEach((k, i) => {
      if (k.screen.name !== "home" && k.key !== entry.key && (oldest < 0 || k.seen < next[oldest].seen)) oldest = i;
    });
    if (oldest < 0) break;
    next.splice(oldest, 1);
  }
  return next;
}

/** The container of the screen currently on display. */
const activeScreen = () => document.querySelector<HTMLElement>("[data-active-screen]");

function RoutedApp() {
  const { screen } = useApp();
  // kids mode drops the tab bar and the desktop rail: the kids corner is the
  // whole app until a parent's PIN turns it off
  const kidsOn = useKidsMode();
  // The cosmic curtain. On every screen change the curtain sweeps up over the
  // OLD screen (it stays rendered until covered, so nothing flashes), the new
  // screen is swapped in underneath, and as the curtain lifts the new screen
  // rises into place with its sections staggering in.
  const reduce = useReducedMotion();
  const key = screen.name + JSON.stringify(screen.params || {});
  const [shown, setShown] = useState(screen);
  const [shownKey, setShownKey] = useState(key);
  const [loading, setLoading] = useState(false);
  // the first curtain is the app opening — it starts closed and holds longer
  // The opening plays once per session — not again if the app remounts or the
  // page reloads on a back navigation.
  const [intro, setIntro] = useState(openingPending);
  const [mounted, setMounted] = useState(false);
  // which constellation the next screen change shows — never the same twice running
  const [animateIn, setAnimateIn] = useState(true);
  // Screens stay mounted once visited (the most recent few, home always),
  // parked out of sight while another is open. Coming back to any of them in
  // the session shows the very same screen — same scroll position, data and
  // pictures already in — instead of rebuilding it while the person is
  // already scrolling (that rebuild was the glitch after "back").
  const shownKeepable = keepable(shown.name);
  const [kept, setKept] = useState<KeptScreen[]>([]);
  useEffect(() => {
    if (!shownKeepable) return;
    setKept((list) => remember(list, { key: shownKey, screen: shown }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey, shownKeepable]);
  // the screen being shown is kept from its very first frame
  const layers = shownKeepable && !kept.some((k) => k.key === shownKey)
    ? [...kept, { key: shownKey, screen: shown, seen: Infinity }]
    : kept;
  // only the returning screen's first moment is settled; motion resumes after
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!settling) return;
    const id = window.setTimeout(() => setSettling(false), 400);
    return () => window.clearTimeout(id);
  }, [settling]);
  useEffect(() => {
    setMounted(true);
    preloadOpening();
    window.setTimeout(() => {
      for (const src of WALL_ART) { const i = new Image(); i.decoding = "async"; i.src = src; }
    }, 2500);
    preloadChandra();
  }, []);
  useLayoutEffect(() => {
    if (reduce) { setShown(screen); setShownKey(key); setIntro(false); return; }
    const viaTab = navIntent.viaTab;
    const isBack = navIntent.back;
    navIntent.viaTab = false;
    navIntent.back = false;
    // Going back returns to a screen that was just on display — show it as it
    // was, instantly, rather than replaying an entrance (that read as a glitch).
    setAnimateIn(!isBack);
    setSettling(isBack);
    // Screens opened from inside a page (not the tab bar) simply rise in.
    if (!intro && !viaTab) { setShown(screen); setShownKey(key); return; }
    setLoading(true);
    // The opening plays the full cosmic curtain over the first screen.
    let cancelled = false;
    if (intro) {
      setShown(screen); setShownKey(key);
      // lift only once the opening has fully played AND the first screen's
      // visible pictures are in (capped, so a slow network can't trap us)
      // the opening timeline only starts once its art is decoded, so count from there
      Promise.all([openingReady().then(() => wait(OPENING_MS)), wait(400).then(() => imagesReady(activeScreen(), 4000))]).then(() => {
        if (cancelled) return;
        setLoading(false); setIntro(false);
        try { sessionStorage.setItem("divasya:intro-played", "1"); } catch {}
      });
      return () => { cancelled = true; };
    }
    // A tab switch: the constellation sky fades over the old screen,
    // the new one is swapped in behind it, and the sky lifts once the
    // constellation has formed.
    const swap = window.setTimeout(() => { setShown(screen); setShownKey(key); }, PAGE_SWAP_MS);
    // lift once the constellation has fully formed AND the new screen's
    // visible pictures have loaded (capped)
    Promise.all([wait(PAGE_HOLD_MS), wait(PAGE_SWAP_MS + 120).then(() => imagesReady(activeScreen(), 2500))]).then(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; window.clearTimeout(swap); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.name, key, reduce]);
  return (
    <div className="flex h-full w-full">
      {!kidsOn && <SideNav />}
      <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* The yellow bar is home's header only. Every other screen carries its
            own ScreenHeader, so stacking this above them made two headers and
            pushed each screen's title down a row. */}
        {screen.name === "home" && <DeskTopBar />}
        <div className="desk-ground relative w-full flex-1 overflow-hidden">
          {/* kept screens: the shown one on display, the rest parked */}
          {layers.map((k) => {
            const active = k.key === shownKey;
            return (
              <div
                key={k.key}
                data-active-screen={active ? "" : undefined}
                aria-hidden={!active}
                className={active ? (animateIn && !reduce ? "screen-stage absolute inset-0" : "screen-instant absolute inset-0") : "screen-parked absolute inset-0"}
              >
                <ScreenParked.Provider value={!active}>
                  <InstantEntry.Provider value={settling && active}>
                    <MotionConfig reducedMotion={settling && active ? "always" : "never"}>
                      <ScreenOverride screen={k.screen}>
                        <Screen />
                      </ScreenOverride>
                    </MotionConfig>
                  </InstantEntry.Provider>
                </ScreenParked.Provider>
              </div>
            );
          })}
          {/* screens with something live (audio, camera, timers, payment) are
              never kept: they mount fresh and fully stop when left */}
          {!shownKeepable && (
            <motion.div
              key={shownKey}
              data-active-screen=""
              initial={reduce || !animateIn ? false : { y: 24 }}
              animate={reduce || !loading ? { y: 0 } : { y: 24 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className={reduce ? "absolute inset-0" : animateIn ? "screen-stage absolute inset-0" : "screen-instant absolute inset-0"}
            >
              <InstantEntry.Provider value={settling}>
                <MotionConfig reducedMotion={settling ? "always" : "never"}>
                  <ScreenOverride screen={shown}>
                    <Screen />
                  </ScreenOverride>
                </MotionConfig>
              </InstantEntry.Provider>
            </motion.div>
          )}
          {!HIDE_NAV.includes(screen.name) && !kidsOn && <BottomNav />}
          <OfflineBanner />
          {/* The daily Namaste greeting is switched off — render <DailyNamastePopup /> here to bring it back. */}
          {/* over everything — tab bar included — so it lives on the body */}
          {mounted && createPortal(<AnimatePresence>{loading && (intro ? <Opening key="intro" /> : <ChandraLoader key="page" />)}</AnimatePresence>, portalRoot())}
        </div>
      </main>
    </div>
  );
}

/** Center-stage wrapper for pre-app screens (splash / login / onboarding). */

/**
 * Shown when a guest opens something that needs an account. It stands on the
 * ground of the screen it guards, under that screen's own title and artwork,
 * with one sentence and the login screen's own buttons, so signing in changes
 * nothing but the content. It is the ONLY thing standing between a guest and
 * the rest of the app.
 */
type WallLook = "cream" | "am" | "pm" | "warm";
type Wall = { title: string; line: string; art: string; look: WallLook; artClass?: string };

function wallFor(screen: ScreenName): Wall {
  switch (screen) {
    case "orders":
      return { title: "My Orders", line: "Sign in to follow your pujas and store orders.", art: "/spot/orders.webp", look: "cream", artClass: wall.artOrders };
    case "journal": {
      // the same hour the journal itself turns from morning to evening
      const morning = new Date().getHours() < 12;
      return morning
        ? { title: "Soul Journal", line: "Sign in to keep your pages safe and private.", art: "/home/ticker/sunrise.webp", look: "am", artClass: wall.artSun }
        : { title: "Soul Journal", line: "Sign in to keep your pages safe and private.", art: "/cosmic/moon-full.webp", look: "pm", artClass: wall.artMoon };
    }
    case "reminders":
      return { title: "Reminders", line: "Sign in to set your temple bell reminders.", art: "/spot/reminders.webp", look: "warm", artClass: wall.artBell };
    case "account":
      return { title: "Account", line: "Sign in to keep your chart, your chanting and your orders in one place.", art: "/spot/onb-name.webp", look: "cream" };
    case "profile":
      return { title: "Your details", line: "Sign in to keep your birth details and your chart.", art: "/spot/onb-dob.webp", look: "cream" };
    case "wallet":
      return { title: "Wallet", line: "Sign in to see your balance and spend it on pujas.", art: "/spot/punya.webp", look: "cream" };
    case "checkout":
      return { title: "Checkout", line: "Sign in so your order can reach you.", art: "/spot/cart.webp", look: "cream" };
    case "consult":
    case "consultChat":
      return { title: "Consult Astrologers", line: "Sign in to talk to an astrologer and keep your conversation.", art: "/spot/onb-time.webp", look: "cream" };
    case "ai":
      return { title: "AI Jyotishi", line: "Sign in so the Jyotishi can read your own chart.", art: "/spot/onb-time.webp", look: "cream" };
    default:
      return { title: "Divasya", line: "Sign in to keep this part of Divasya with you.", art: "/spot/onb-name.webp", look: "cream" };
  }
}

function SignInWall({ screen }: { screen: ScreenName }) {
  const { back, haptic, signInGoogle, signInApple } = useApp();
  // Apple's button belongs only inside the iPhone app (App Store rule 4.8),
  // and there it leads, exactly as the login screen orders them.
  const ios = useIsIosApp();
  const [busy, setBusy] = useState<false | "google" | "apple">(false);
  const [note, setNote] = useState<string | null>(null);
  const artRef = useRef<HTMLImageElement>(null);
  // read once per guarded screen, so the journal's morning or evening holds still
  const w = useMemo(() => wallFor(screen), [screen]);
  const isBell = screen === "reminders";

  async function google() {
    haptic(8);
    setBusy("google"); setNote(null);
    try {
      await signInGoogle();  // full-page redirect
    } catch (e) {
      setBusy(false);
      const detail = (e as Error)?.message?.slice(0, 140);
      setNote(detail ? `Google sign-in failed: ${detail}` : "Couldn't start Google sign-in. Please try again.");
    }
  }

  async function apple() {
    haptic(8);
    setBusy("apple"); setNote(null);
    try {
      await signInApple();   // native sheet; SIGNED_IN fires in-page
    } catch (e) {
      setBusy(false);
      const detail = (e as Error)?.message?.slice(0, 140);
      setNote(detail ? `Apple sign-in failed: ${detail}` : "Couldn't start Apple sign-in. Please try again.");
    }
  }

  // the reminders bell rings when touched, the same bell the screen behind it plays
  function ring() {
    bell(700, 1.4, 0.2);
    haptic([10, 30, 10]);
    const b = artRef.current;
    if (!b) return;
    b.classList.remove(wall.ring);
    void b.offsetWidth;
    b.classList.add(wall.ring);
  }

  return (
    <div className={cx(wall.root, wall[w.look])}>
      <div className={wall.head}>
        <button className={wall.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <h1 className={wall.headTitle}>{w.title}</h1>
        <span className={wall.ic} />
      </div>
      <div className={wall.main}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={artRef}
          className={cx(wall.art, w.artClass)}
          src={w.art}
          alt=""
          decoding="sync"
          fetchPriority="high"
          onClick={isBell ? ring : undefined}
        />
        <p className={wall.line}>{w.line}</p>
        <div className={wall.btns}>
          {ios && (
            <button className={cx(wall.btn, wall.apple)} onClick={apple} disabled={busy !== false}>
              <WallAppleMark /> <span>{busy === "apple" ? "Connecting" : "Continue with Apple"}</span>
            </button>
          )}
          <button className={cx(wall.btn, wall.google)} onClick={google} disabled={busy !== false}>
            <WallGoogleMark /> <span>{busy === "google" ? "Connecting" : "Continue with Google"}</span>
          </button>
        </div>
        {note && <p className={wall.note}>{note}</p>}
        <button className={wall.later} onClick={() => { haptic(6); back(); }}>Not now</button>
      </div>
    </div>
  );
}

// The login screen's marks (components/screens/login.tsx), kept here so the
// wall does not pull the login screen's chunk into the app shell.
function WallAppleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden>
      <path d="M17.05 12.54c-.03-2.92 2.39-4.32 2.5-4.39-1.36-1.99-3.48-2.26-4.23-2.29-1.8-.18-3.51 1.06-4.42 1.06-.9 0-2.32-1.03-3.81-1-1.96.03-3.77 1.14-4.78 2.9-2.04 3.54-.52 8.78 1.47 11.65.97 1.4 2.13 2.98 3.65 2.92 1.46-.06 2.01-.95 3.78-.95 1.77 0 2.26.95 3.81.92 1.58-.03 2.58-1.43 3.54-2.84 1.12-1.63 1.58-3.21 1.6-3.29-.03-.02-3.08-1.18-3.11-4.69zM14.14 3.96c.8-.97 1.34-2.32 1.19-3.66-1.15.05-2.55.77-3.38 1.74-.74.86-1.39 2.23-1.22 3.55 1.29.1 2.6-.65 3.41-1.63z" />
    </svg>
  );
}
function WallGoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.4 5.4 2.5 13.3l7.8 6.1C12.2 13.2 17.6 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.9 7.2l7.5 5.8C43.9 38 46.5 31.8 46.5 24.5z" />
      <path fill="#FBBC05" d="M10.3 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.5 10.7l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.8-3.7-13.7-8.9l-7.8 6.1C6.4 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function Stage({ children, scroll }: { children: React.ReactNode; scroll?: boolean }) {
  return (
    <div className={`mx-auto h-full w-full max-w-[460px] ${scroll ? "overflow-y-auto no-scrollbar" : "overflow-hidden"}`}>
      {children}
    </div>
  );
}

// While the session loads, show the same night sky the opening curtain starts
// on — no white page, no logo — so the app opens straight into the cosmic
// intro without a flash in between.
function Splash() {
  return <OpeningSplash />;
}

/**
 * Screens that genuinely belong to an account. Everything not listed here —
 * panchang, darshan, the library, festivals, vastu, the mala, browsing the
 * store and the puja catalogue — is open to everyone, which is what App Store
 * guideline 5.1.1(v) requires: an app may not demand registration to reach
 * content that is not account based.
 */
const WALL_ART = ["/cosmic/moon-full.webp", "/home/ticker/sunrise.webp", "/spot/cart.webp", "/spot/onb-dob.webp", "/spot/onb-name.webp", "/spot/onb-time.webp", "/spot/orders.webp", "/spot/punya.webp", "/spot/reminders.webp"];

const AUTH_REQUIRED: ScreenName[] = [
  "account", "profile", "orders", "wallet", "checkout",
  "ai", "journal", "reminders",
];

function Gate() {
  const { loading, user, profileLoaded, needsOnboarding } = useApp();
  if (loading) return <Splash />;
  // A signed-in user still finishes onboarding first; a guest goes straight in.
  if (user) {
    if (!profileLoaded) return <Splash />;
    if (needsOnboarding) return <Stage scroll><OnboardingScreen /></Stage>;
  }
  return <RoutedApp />;
}

function Inner() {
  // the light tap on every button, link and control (components/feel)
  useFeelTaps();
  return (
    <>
      {/* The interface translator sits above the router so a language switch
          reaches everything: onboarding, the sign-in wall, the offline screen,
          sheets and portals, and the screens kept alive in the background. */}
      <I18nDom />
      <Gate />
      {/* In-app notification toasts are hidden for now — turn back on by
          rendering <PushToast /> here. */}
      {/* Global offline takeover — sits above everything, dismisses on reconnect. */}
      <OfflineGate />
      {/* payment successful, Punya won, +N Punya and the delight moments (lib/feel show* calls) */}
      <FeelHost />
      {/* the day's own moments: the daily visit banner and the birthday blessing */}
      <MomentsWatcher />
    </>
  );
}

/**
 * Pins the app to the part of the screen you can actually see. When a phone
 * keyboard opens, the visible area shrinks but the page keeps its full height,
 * so the browser lets the whole page slide — white space and old messages
 * showing under the chat input. Here the app's frame follows the visual
 * viewport exactly (height and offset), and the page itself never scrolls.
 */
function useVisualViewportFrame() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    // Writing a root variable restyles the whole document, so only write when
    // a value really changed, and at most once a frame.
    let h = -1, top = -1, raf = 0;
    const apply = () => {
      raf = 0;
      const nh = Math.round(vv.height), nt = Math.round(vv.offsetTop);
      if (nh !== h) { h = nh; root.style.setProperty("--app-h", `${nh}px`); }
      if (nt !== top) { top = nt; root.style.setProperty("--app-top", `${nt}px`); }
    };
    const sync = () => { if (!raf) raf = requestAnimationFrame(apply); };
    apply();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);
}

export function AppShell() {
  useVisualViewportFrame();
  // On a desktop the app doesn't run at all — the gate asks for a phone.
  const desktop = useIsDesktop();
  return (
    // One weight for every Phosphor glyph in the app. The hand-drawn set in
    // components/icons.tsx is stroked at 1.4, and Phosphor's "light" is the
    // closest match — set once here so the two families read as one system.
    <IconContext.Provider value={{ weight: "light" }}>
      <DesktopGate />
      {!desktop && (
        <AppProvider>
          <div className="app-frame w-full overflow-hidden">
            <Inner />
          </div>
        </AppProvider>
      )}
    </IconContext.Provider>
  );
}
