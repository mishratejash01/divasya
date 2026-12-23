"use client";

import { ScreenName } from "./app-context";
import type { DevotionalIllustrationName } from "./ui";
import { screenHiddenByPremium } from "@/lib/premium-client";

export type NavEntry = {
  label: string;
  hint: string;
  /** Iconify name (Solar bold-duotone + game-icons for Hindu-culture marks).
   *  Browse at icones.js.org. Rendered with <Iconify icon={...} />. */
  icon: string;
  /** Purpose-matched artwork from the supplied illustration sheets. */
  art?: DevotionalIllustrationName;
  to: ScreenName;
  params?: Record<string, unknown>;
};

/**
 * Screens iOS must not offer.
 *
 * Live Darshan presents third-party YouTube temple broadcasts as a feature of
 * this app. App Store guideline 5.2.3 requires documented rights to do that,
 * and we hold none yet, so the feature is absent on iPhone and iPad for every
 * user, not merely hidden from a reviewer. Android and the web keep it.
 *
 * Playback itself was always the official YouTube embed, restricted to videos
 * their owners had marked embeddable, so this is about paperwork rather than a
 * change in how a stream is fetched.
 */
export const IOS_HIDDEN: ReadonlySet<ScreenName> = new Set<ScreenName>(["temple"]);

/** A group's entries, minus anything iOS may not offer. A premium screen that
 *  has been priced is also hidden on iOS (App Store rule 3.1.1); with no price
 *  set, screenHiddenByPremium() is always false. See lib/premium.ts. */
export function navEntries(group: NavGroup, ios: boolean): NavEntry[] {
  return group.entries.filter((e) => !(ios && IOS_HIDDEN.has(e.to)) && !screenHiddenByPremium(e.to));
}

export type NavGroup = {
  id: string;
  title: string;
  note: string;
  entries: NavEntry[];
  /** "list" (default) is icon + title + hint in a ruled card. "grid" is bare
   *  icon-and-title tiles with no note and no hints — the store shelf. */
  layout?: "list" | "grid";
};

/**
 * Every place the app can take you, written once.
 *
 * The menu, the sidebar, the home shelves and the category pages all read from
 * this map, so a screen cannot appear in one and be missing from another.
 */
export const NAV: Record<string, NavGroup> = {
  astro: {
    id: "astro",
    title: "Astrology",
    note: "Your chart, the day's reckoning, and someone to ask.",
    layout: "grid",
    entries: [
      { label: "My Kundli", hint: "Your birth chart, cast and read", icon: "solar:star-bold-duotone", art: "star", to: "kundli" },
      { label: "AI Jyotishi", hint: "Ask anything about your chart", icon: "solar:eye-scan-bold-duotone", art: "eye", to: "ai", params: { mode: "jyotishi" } },
      { label: "Talk to a Deity", hint: "Sit with your chosen deity", icon: "mdi:temple-hindu", art: "om", to: "ai", params: { mode: "deity" } },
      { label: "Panchang", hint: "The lunar day, birth star and good times today", icon: "solar:calendar-bold-duotone", art: "panchang", to: "panchang" },
      { label: "Hindu Calendar", hint: "Fasts, festivals and every lunar day", icon: "solar:calendar-date-bold-duotone", art: "sun", to: "calendar" },
      { label: "Horoscope", hint: "Today, this week, this month and this year, for every sign", icon: "solar:stars-bold-duotone", art: "sitara", to: "rashifal" },
      { label: "Transits", hint: "Where the planets are today, and what it means for you", icon: "solar:planet-bold-duotone", art: "chakra", to: "transits" },
      { label: "Horoscope Match", hint: "Match two horoscopes for marriage", icon: "solar:hearts-bold-duotone", art: "lotus", to: "matching" },
      { label: "Good Day Finder", hint: "Good dates chosen from your own chart", icon: "solar:calendar-mark-bold-duotone", art: "diya", to: "muhurta" },
      // Consult (talk to a real astrologer) is hidden for now — the screen and
      // route stay; re-add this entry to bring it back.
      { label: "Baby Names", hint: "Name a child by their birth star", icon: "solar:smile-circle-bold-duotone", art: "time", to: "naamkaran" },
    ],
  },
  devotion: {
    id: "devotion",
    title: "Devotion",
    note: "Daily practice, and darshan wherever you are.",
    layout: "grid",
    entries: [
      { label: "Mala Jaap", hint: "Count your rounds, hands-free if you like", icon: "game-icons:prayer-beads", art: "rudraksha", to: "mala" },
      { label: "My Mandir", hint: "Your own shrine, with lamp, flowers and prayer", icon: "material-symbols:temple-hindu-rounded", art: "trishul", to: "mandir" },
      { label: "Online Puja", hint: "Book a puja at a temple", icon: "game-icons:lotus", art: "lotus", to: "puja" },
      { label: "Live Darshan", hint: "Watch temple worship as it happens", icon: "solar:eye-bold-duotone", art: "sun", to: "temple" },
      { label: "Chadhava", hint: "Send an offering", icon: "game-icons:flowers", art: "hibiscus", to: "puja", params: { tab: "chadhava" } },
      { label: "Festivals", hint: "What is coming, and how it is kept", icon: "solar:fire-bold-duotone", art: "diya", to: "festivals" },
      { label: "Journeys", hint: "Guided practice for 21, 28 or 40 days", icon: "solar:flag-2-bold-duotone", art: "swastik", to: "journeys" },
      { label: "Divine Paths", hint: "A deity-led path to walk", icon: "solar:map-point-wave-bold-duotone", art: "feather", to: "paths" },
      { label: "Jyotirlingas and Shakti Peethas", hint: "The twelve and the fifty-one, with directions", icon: "mdi:temple-hindu", art: "nandi", to: "sites" },
    ],
  },
  store: {
    id: "store",
    title: "The Store",
    note: "",
    layout: "list",
    entries: [
      { label: "My Orders", hint: "", icon: "solar:box-bold-duotone", art: "conch", to: "orders" },
      { label: "Everything", hint: "", icon: "solar:shop-2-bold-duotone", art: "sitara", to: "shop" },
      { label: "Rudraksha", hint: "", icon: "game-icons:prayer-beads", art: "rudraksha", to: "shop", params: { cat: "rudraksha" } },
      { label: "Zodiac Bands", hint: "", icon: "solar:star-circle-bold-duotone", art: "chakra", to: "shop", params: { cat: "rashi" } },
      { label: "Birth Number Bands", hint: "", icon: "solar:calculator-bold-duotone", art: "time", to: "shop", params: { cat: "mulank" } },
      { label: "Bracelets", hint: "", icon: "game-icons:linked-rings", art: "namamVaishnav", to: "shop", params: { cat: "bracelets" } },
      { label: "Malas", hint: "", icon: "game-icons:prayer-beads", art: "tulsi", to: "shop", params: { cat: "malas" } },
      { label: "Anklets", hint: "", icon: "game-icons:gem-pendant", art: "namamVishnu", to: "shop", params: { cat: "anklets" } },
      { label: "Studio", hint: "", icon: "solar:pallete-2-bold-duotone", art: "journal", to: "shop", params: { cat: "studio" } },
    ],
  },
  tools: {
    id: "tools",
    title: "Guides",
    note: "The reference shelf.",
    layout: "grid",
    entries: [
      { label: "Vastu", hint: "Which direction each room wants", icon: "solar:compass-bold-duotone", art: "wellness", to: "vastu" },
      { label: "Gita Wisdom", hint: "Every verse, in six layers", icon: "solar:book-bookmark-bold-duotone", art: "flute", to: "gita" },
      { label: "Spiritual Library", hint: "Readings on practice and belief", icon: "solar:book-2-bold-duotone", art: "journal", to: "library" },
      { label: "Soul Journal", hint: "A quiet page, always waiting", icon: "solar:pen-new-square-bold-duotone", art: "damru", to: "journal" },
      { label: "Today's message", hint: "One verse, every morning", icon: "solar:letter-bold-duotone", art: "palash", to: "sandesh" },
      { label: "Reminders", hint: "Gentle temple-bell nudges", icon: "solar:bell-bold-duotone", art: "diya", to: "reminders" },
      { label: "Kids Corner", hint: "Gita stories and mantras for children", icon: "solar:smile-circle-bold-duotone", art: "mushak", to: "kids" },
      { label: "Community", hint: "Share thoughts, prayers and darshan", icon: "solar:users-group-rounded-bold-duotone", to: "community" },
      { label: "Refer and earn", hint: "Invite friends and family, earn Punya", icon: "solar:gift-bold-duotone", to: "refer" },
    ],
  },
};

export const NAV_ORDER = ["astro", "devotion", "store", "tools"] as const;
