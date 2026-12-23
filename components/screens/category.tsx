"use client";

import type { CSSProperties } from "react";
import { CaretLeft } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { DevotionalIllustration } from "../ui";
import { NAV, navEntries, type NavEntry, type NavGroup } from "../nav-map";
import { isIosApp } from "@/lib/platform";
import s from "./category.module.css";

/**
 * The categories behind the main tabs, and the single source of truth for what
 * each one contains. The sidebar and this screen both read from here, so a tool
 * cannot appear in one and be missing from the other.
 */
/** Kept for the sidebar's import; the map itself lives in nav-map. */
export const CATEGORIES = NAV;

/** The nav map's entry for a screen (and tab), so a group built here keeps its label and hint. */
const entryFor = (to: string, label?: string): NavEntry => {
  for (const g of Object.values(NAV)) {
    const e = g.entries.find((x) => x.to === to && (!label || x.label === label));
    if (e) return e;
  }
  throw new Error(`no nav entry for ${to}`);
};

/**
 * Home's bands that are not groups of the shared nav map: Panchang and
 * Auspicious Times (tools that live in Astrology and Devotion there), and
 * Community and Rewards. Their "More" opens this screen, so every tool of the
 * band is listed here. Kept local so the menu and search stay as they were.
 */
const HOME_GROUPS: Record<string, NavGroup> = {
  panchang: {
    id: "panchang",
    title: "Panchang and Auspicious Times",
    note: "",
    layout: "grid",
    entries: [entryFor("panchang"), entryFor("muhurta"), entryFor("festivals"), entryFor("calendar")],
  },
  community: {
    id: "community",
    title: "Community and Rewards",
    note: "",
    layout: "grid",
    entries: [
      { label: "Refer and earn", hint: "Invite friends and earn Punya", icon: "solar:gift-bold-duotone", art: "lotus", to: "refer" },
      { label: "Community", hint: "Posts, prayers and darshan photos from devotees", icon: "solar:users-group-rounded-bold-duotone", art: "om", to: "community" },
      { label: "Daily gift", hint: "Your Punya for today", icon: "solar:gift-bold-duotone", art: "diya", to: "refer" },
      { label: "Write a post", hint: "Share a thought or a darshan", icon: "solar:pen-new-square-bold-duotone", art: "journal", to: "community", params: { compose: true } },
    ],
  },
};
const GROUPS: Record<string, NavGroup> = { ...NAV, ...HOME_GROUPS };

/**
 * Hub card family: one soft wash per hub, full-colour artwork rising out of the
 * top of each card. The wash, art and order are local to this screen so the
 * shared nav map stays untouched.
 */
type Hub = {
  /** Card wash, top-left to bottom-right. */
  wash: [string, string];
  /** Wider art box (Guides: scrolls and books are landscape pieces). */
  wideArt?: boolean;
  /** Dark blocks with light text (Store: the gold artwork needs a deep ground). */
  dark?: boolean;
  /** Artwork per entry label. Anything missing falls back to the nav-map illustration. */
  art: Record<string, string>;
  /** Plain-English hint overrides, by label. */
  hint?: Record<string, string>;
  /** Display order by label; entries not listed keep their place after these. */
  order?: string[];
  /** Entries that exist as screens but are not in the shared nav map. */
  extra?: (NavEntry & { wide?: boolean })[];
};

const HUBS: Record<string, Hub> = {
  devotion: {
    wash: ["#F6F2FE", "#ECE5FB"],
    art: {
      "Mala Jaap": "/home/tools/mala-jaap.webp",
      "My Mandir": "/home/tools/my-mandir.webp",
      "Online Puja": "/home/tools/online-puja.webp",
      "Live Darshan": "/home/tools/darshan.webp",
      "Chadhava": "/mandir/flowers/marigold.webp",
      "Festivals": "/home/tools/festivals.webp",
      "Journeys": "/mandir/bell.webp",
      "Divine Paths": "/spot/deity-krishna.webp",
      "Sacred Sites": "/hidden-sacred/map-uttar-pradesh.webp",
    },
    hint: {
      "Journeys": "21, 28 and 40-day guided practice",
      "Divine Paths": "A path led by your deity",
    },
    extra: [
      { label: "Sacred Sites", hint: "Hidden temples and holy places, state by state", icon: "solar:map-point-bold-duotone", to: "sacred", wide: true },
    ],
  },
  tools: {
    wash: ["#FDF8EE", "#F5EAD3"],
    wideArt: true,
    art: {
      "Daily Sandesh": "/guides/sandesh.webp",
      "Gita Wisdom": "/guides/gita-pair.webp",
      "Spiritual Library": "/guides/library.webp",
      "Vastu": "/guides/vastu.webp",
      "Soul Journal": "/spot/journal.webp",
      "Reminders": "/spot/reminders.webp",
    },
    order: ["Daily Sandesh", "Gita Wisdom", "Spiritual Library", "Vastu", "Soul Journal", "Reminders"],
  },
  store: {
    wash: ["#1E2A4A", "#10172C"],
    dark: true,
    art: {},
  },
  astro: {
    wash: ["#F1F5FE", "#E3EAFA"],
    art: {
      "My Kundli": "/home/tools/my-kundli.webp",
      "AI Jyotishi": "/home/tools/ai-jyotishi.webp",
      "Talk to a Deity": "/spot/deity-ganesha.webp",
      "Talk to an Astrologer": "/home/tools/talk-jyotishi.webp",
      "Panchang": "/home/tools/panchang.webp",
      "Good Day Finder": "/home/tools/muhurat.webp",
      "Hindu Calendar": "/cosmic/moon-full.webp",
      "Horoscope": "/cosmic/zodiac.webp",
      "Transits": "/home/ticker/nakshatra.webp",
    },
    // the screen is a Coming soon page until consultations open
    extra: [
      { label: "Talk to an Astrologer", hint: "Coming soon", icon: "solar:chat-round-call-bold-duotone", to: "consult" },
    ],
  },
  panchang: {
    wash: ["#EEF7F5", "#DCEDEA"],
    art: {
      "Panchang": "/home/tools/panchang.webp",
      "Good Day Finder": "/home/tools/muhurat.webp",
      "Festivals": "/home/tools/festivals.webp",
      "Hindu Calendar": "/cosmic/moon-full.webp",
    },
  },
  community: {
    wash: ["#FCF0F2", "#F6E2E6"],
    art: {
      "Refer and earn": "/spot/punya.webp",
      "Community": "/spot/deity-ganesha.webp",
      "Write a post": "/spot/journal.webp",
    },
  },
};
const FALLBACK_HUB: Hub = { wash: ["#F6F2FE", "#ECE5FB"], art: {} };

export function CategoryScreen() {
  const { screen, back, go, haptic } = useApp();
  const ios = isIosApp();
  const id = (screen.params?.id as string) || "astro";
  const cat = GROUPS[id] ?? GROUPS.astro;
  const hub = HUBS[cat.id] ?? FALLBACK_HUB;

  let entries: (NavEntry & { wide?: boolean })[] = [...navEntries(cat, ios), ...(hub.extra ?? [])];
  if (hub.order) {
    const rank = (l: string) => { const i = hub.order!.indexOf(l); return i < 0 ? 999 : i; };
    entries = [...entries].sort((a, b) => rank(a.label) - rank(b.label));
  }

  const style = { "--wash-a": hub.wash[0], "--wash-b": hub.wash[1] } as CSSProperties;

  return (
    <div className={[s.screen, hub.dark ? s.dark : ""].join(" ")} style={style}>
      <div className={s.head}>
        <button onClick={back} aria-label="Back" className={s.ic}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <h1 className={s.title}>{cat.title}</h1>
        <span className={s.ic} aria-hidden />
      </div>

      <div className={`${s.scroll} no-scrollbar`}>
        <div className={s.grid}>
          {entries.map((t, i) => {
            const art = hub.art[t.label];
            const isBell = cat.id === "devotion" && t.to === "journeys";
            return (
              <button
                key={t.label}
                onClick={() => { haptic(8); go(t.to, t.params); }}
                className={[s.card, t.wide ? s.wide : "", hub.wideArt && !t.wide ? s.wideArt : ""].join(" ")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {art ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={art} alt="" className={[s.art, isBell ? s.bell : ""].join(" ")} />
                ) : t.art ? (
                  <DevotionalIllustration name={t.art} alt="" className={s.art} />
                ) : null}
                <b className={s.name}>{t.label}</b>
                <span className={s.hint}>{hub.hint?.[t.label] ?? t.hint}</span>
                {t.to === "temple" && (
                  <em className={s.live}><i />Live now</em>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
