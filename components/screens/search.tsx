"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CaretRight } from "@phosphor-icons/react";
import { useApp, type ScreenName } from "../app-context";
import { DevotionalIllustration, type DevotionalIllustrationName } from "../ui";
import { Iconify } from "../iconify";
import { NAV, NAV_ORDER, navEntries } from "../nav-map";
import { isIosApp } from "@/lib/platform";
import { searchFeatures, type FeatureDoc } from "@/lib/search";
import { loadDict } from "@/lib/i18n/load";
import { translateText, type CompiledDict } from "@/lib/i18n/translate";

/**
 * Find a feature by typing instead of hunting through the shelves.
 *
 * The index is the nav map itself (so a screen hidden on iPhone is never
 * offered there), plus the few screens that live outside it, plus the words
 * people actually use for each ("horoscope", "marriage", "jaap"). In any
 * language other than English the translated names are searchable too.
 */

type Doc = FeatureDoc & { to: ScreenName; params?: Record<string, unknown>; icon: string; art?: DevotionalIllustrationName };

// everyday words per destination, keyed by screen (and params, where one
// screen serves two features)
const KEYWORDS: Record<string, string[]> = {
  kundli: ["janam kundali", "kundali", "birth chart", "janampatri", "horoscope chart", "lagna"],
  "ai:jyotishi": ["astrologer", "ask", "chat", "question", "jyotish", "ai"],
  "ai:deity": ["god", "bhagwan", "pray", "talk", "devta", "chat"],
  panchang: ["tithi", "nakshatra", "rahu kaal", "choghadiya", "today", "muhurat", "sunrise"],
  naamkaran: ["naamkaran", "namkaran", "baby name", "names", "child name", "naming"],
  rashifal: ["horoscope", "rashi phal", "rashiphal", "zodiac", "weekly", "monthly", "yearly", "prediction"],
  calendar: ["calendar", "month", "ekadashi", "purnima", "amavasya", "vrat", "festival dates", "date", "pradosh"],
  transits: ["gochar", "transit", "planets", "graha", "yuti", "conjunction", "retrograde", "sade sati"],
  matching: ["marriage", "kundli milan", "gun milan", "guna", "compatibility", "match", "mangal dosha", "manglik", "shaadi", "vivah"],
  muhurta: ["muhurat", "shubh muhurat", "auspicious date", "good day", "griha pravesh", "vehicle", "wedding date"],
  mala: ["japa", "jaap", "jap", "naam jap", "chant", "count", "rosary", "mantra"],
  mandir: ["temple at home", "aarti", "diya", "pooja room", "prasad", "flower", "shrine"],
  puja: ["pooja", "book puja", "online puja", "havan", "anushthan"],
  "puja:chadhava": ["offering", "chadava", "donate", "seva"],
  temple: ["live", "darshan", "aarti live", "stream", "video"],
  festivals: ["tyohar", "festival", "diwali", "holi", "navratri", "upcoming"],
  journeys: ["sadhana", "21 days", "40 days", "challenge", "practice"],
  paths: ["path", "deity path", "spiritual path"],
  sites: ["jyotirlinga", "shakti peetha", "shaktipeeth", "pilgrimage", "tirth", "yatra", "temples", "directions", "map"],
  sacred: ["hidden temples", "temples by state", "unique temples", "state wise", "directions", "map"],
  vastu: ["vaastu", "home", "direction", "compass", "room", "house"],
  gita: ["bhagavad gita", "geeta", "shloka", "verse", "krishna", "arjuna"],
  library: ["articles", "read", "knowledge", "learn"],
  journal: ["diary", "write", "reflection", "notes", "soul"],
  sandesh: ["daily message", "thought of the day", "quote", "verse of the day"],
  reminders: ["alarm", "notification", "remind"],
  kids: ["children", "child", "kids mode", "gita for kids", "bal", "stories"],
  shop: ["store", "buy", "rudraksha", "bracelet", "mala beads", "shopping"],
  orders: ["my orders", "track", "delivery"],
  profile: ["birth details", "edit profile", "date of birth", "place"],
  wallet: ["money", "balance", "punya"],
  account: ["settings", "sign out", "logout", "share app"],
};

// screens that are not on a nav shelf but worth finding
const EXTRA: Omit<Doc, "keywords" | "alt">[] = [
  { id: "sacred", label: "Hidden Sacred temples", hint: "Temples state by state, with directions", group: "Devotion", to: "sacred", icon: "mdi:temple-hindu", art: "lotus" },
  { id: "profile", label: "My details", hint: "Birth date, time and place", group: "Account", to: "profile", icon: "solar:user-id-bold-duotone" },
  { id: "account", label: "Account", hint: "Your account and settings", group: "Account", to: "account", icon: "solar:user-circle-bold-duotone" },
  { id: "wallet", label: "Wallet", hint: "Your balance", group: "Account", to: "wallet", icon: "solar:wallet-bold-duotone" },
];

const keyOf = (to: string, params?: Record<string, unknown>) =>
  params?.mode ? `${to}:${params.mode}` : params?.tab ? `${to}:${params.tab}` : to;

function buildIndex(ios: boolean): Doc[] {
  const docs: Doc[] = [];
  for (const gid of NAV_ORDER) {
    const g = NAV[gid];
    navEntries(g, ios).forEach((e, i) => {
      // the store shelf lists categories; one "Store" entry is enough
      if (gid === "store" && e.to === "shop" && e.params) return;
      docs.push({
        id: `${gid}-${i}`, label: gid === "store" && e.to === "shop" ? "The Store" : e.label,
        hint: e.hint || g.note, group: g.title, to: e.to, params: e.params, icon: e.icon, art: e.art,
        keywords: KEYWORDS[keyOf(e.to, e.params)] ?? [],
      });
    });
  }
  for (const x of EXTRA) docs.push({ ...x, keywords: KEYWORDS[x.to] ?? [] });
  return docs;
}

export function SearchScreen() {
  const { back, go, haptic, uiLang } = useApp();
  const ios = isIosApp();
  const [q, setQ] = useState("");
  const [dict, setDict] = useState<CompiledDict | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { const t = window.setTimeout(() => inputRef.current?.focus(), 350); return () => window.clearTimeout(t); }, []);
  useEffect(() => {
    let on = true;
    if (uiLang === "en") { setDict(null); return; }
    loadDict(uiLang).then((d) => { if (on) setDict(d); });
    return () => { on = false; };
  }, [uiLang]);

  const index = useMemo(() => {
    const docs = buildIndex(ios);
    if (!dict) return docs;
    return docs.map((d) => ({
      ...d,
      alt: [translateText(dict, d.label), translateText(dict, d.hint)].filter((x): x is string => !!x),
    }));
  }, [ios, dict]);

  const results = useMemo(() => searchFeatures(index, q), [index, q]);
  const groups = NAV_ORDER.map((g) => NAV[g].title);

  const open = (d: Doc) => { haptic(6); go(d.to, d.params); };

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <div
        className="sticky top-0 z-30"
        style={{ background: "linear-gradient(155deg, #C0440E 0%, #8A2B22 60%, #6E1D2E 100%)", borderBottomLeftRadius: 16, borderBottomRightRadius: 16 }}
      >
        <div className="flex items-center gap-3 gutter" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 16px)", paddingBottom: 16 }}>
          <button onClick={back} aria-label="Back" className="shrink-0 -ml-1">
            <Iconify icon="solar:alt-arrow-left-linear" width={24} height={24} className="text-[#FBE8C6]" />
          </button>
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 py-2.5" style={{ background: "#FFFFFF" }}>
            <Iconify icon="solar:magnifer-linear" width={18} height={18} className="shrink-0 text-muted" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Kundli, Panchang, Mala…"
              aria-label="Search features"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
            />
            {q && (
              <button onClick={() => setQ("")} aria-label="Clear search" className="shrink-0">
                <Iconify icon="solar:close-circle-bold" width={18} height={18} className="text-muted" />
              </button>
            )}
          </label>
        </div>
      </div>

      {q.trim() ? (
        <div className="gutter pt-3">
          {results.length === 0 ? (
            <div className="mt-10 text-center">
              <Iconify icon="solar:magnifer-zoom-out-bold-duotone" width={40} height={40} className="mx-auto text-[var(--bhagwa)] opacity-70" />
              <p className="mt-3 text-[13px] text-ink">Nothing matches that yet.</p>
              <p className="mt-1 text-[12px] text-muted">Try a word like kundli, mala, panchang or puja.</p>
            </div>
          ) : (
            <>
              <p className="eyebrow mb-1 text-muted">{results.length === 1 ? "1 feature" : `${results.length} features`}</p>
              {results.map((d) => <Row key={d.id} d={d} onOpen={open} />)}
            </>
          )}
        </div>
      ) : (
        // no query: the whole app, grouped, so the screen is useful before typing
        groups.map((title) => {
          const rows = index.filter((d) => d.group === title);
          if (!rows.length) return null;
          return (
            <div key={title} className="gutter pt-4">
              <h3 className="section-title mb-1">{title}</h3>
              {rows.map((d) => <Row key={d.id} d={d} onOpen={open} />)}
            </div>
          );
        })
      )}
    </div>
  );
}

function Row({ d, onOpen }: { d: Doc; onOpen: (d: Doc) => void }) {
  return (
    <button
      onClick={() => onOpen(d)}
      className="flex w-full items-center gap-3 border-t border-[var(--line)] px-1 py-2.5 text-left transition-colors first-of-type:border-t-0 hover:bg-[var(--surface-2)]"
    >
      {d.art ? (
        <DevotionalIllustration name={d.art} alt="" className="h-9 w-9 shrink-0" />
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center">
          <Iconify icon={d.icon} width={22} height={22} className="text-[var(--icon-ink)]" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium leading-tight text-ink">{d.label}</span>
        <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-muted">{d.hint}</span>
      </span>
      <CaretRight size={13} className="shrink-0 text-ink" />
    </button>
  );
}
