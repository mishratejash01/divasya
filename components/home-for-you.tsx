"use client";

import { useApp, type ScreenName } from "./app-context";
import { IOS_HIDDEN, NAV } from "./nav-map";
import { cx } from "./ui";
import { isIosApp } from "@/lib/platform";
import { screenHiddenByPremium } from "@/lib/premium-client";
import { pickForYou } from "@/lib/types";

// ============================================================================
//  "Picked for you" on home: the places that match what someone said brought
//  them here at onboarding (profile.interests). Nothing at all when they
//  skipped the question, so home is unchanged for them.
// ============================================================================

// Full-colour artwork in the style of home's tool tiles. Labels and hints come
// from the nav map, so a tile reads exactly like the same place in the menu.
const ART: Partial<Record<ScreenName, string>> = {
  kundli: "/home/tools/my-kundli.webp",
  rashifal: "/home/ticker/nakshatra.webp",
  mala: "/home/tools/mala-jaap.webp",
  sites: "/spot/journeys.webp",
  sacred: "/spot/darshan.webp",
  calendar: "/spot/festivals.webp",
  panchang: "/home/tools/panchang.webp",
  gita: "/home/trust/tradition.webp",
  kids: "/spot/deity-krishna.webp",
  puja: "/home/tools/online-puja.webp",
};

// The Hidden Sacred has a home section but no menu entry.
const EXTRA: Partial<Record<ScreenName, { label: string; hint: string }>> = {
  sacred: { label: "The Hidden Sacred", hint: "Lesser-known temples, state by state" },
};

function entryFor(to: ScreenName): { label: string; hint: string } | null {
  for (const g of Object.values(NAV)) {
    const e = g.entries.find((x) => x.to === to && !x.params);
    if (e) return { label: e.label, hint: e.hint };
  }
  return EXTRA[to] ?? null;
}

export function HomeForYou() {
  const { profile, go, haptic } = useApp();
  const ios = isIosApp();
  const tiles = pickForYou(profile?.interests)
    // the picker never offers Live Darshan; this also keeps out anything
    // iPhone may not show, and a premium screen once it is priced
    .filter((to) => !(ios && IOS_HIDDEN.has(to)) && !screenHiddenByPremium(to))
    .flatMap((to) => {
      const e = entryFor(to);
      const art = ART[to];
      return e && art ? [{ to, art, ...e }] : [];
    });
  if (!tiles.length) return null;

  // Three or four fill one row of home's square tiles. One or two would leave
  // a ragged row, so they get wider tiles with the hint beside the art.
  const wide = tiles.length <= 2;

  return (
    <div className="gutter pt-3 lg:col-span-2" data-i18n-new>
      <section className="px-1 pt-1">
        <h3 className="section-title mb-2.5">Picked for you</h3>
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}
        >
          {tiles.map((t) => (
            <button
              key={t.to}
              onClick={() => { haptic(8); go(t.to); }}
              className={cx("home-block", wide && "!min-h-[84px] !flex-row !justify-start !gap-3 !px-3 text-left")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={t.art}
                alt=""
                loading="lazy"
                decoding="async"
                className="home-block-art h-12 w-12 shrink-0 object-contain lg:h-14 lg:w-14"
              />
              {wide ? (
                <span className="min-w-0">
                  <span className="block font-display text-[15px] leading-tight text-ink">{t.label}</span>
                  <span className="mt-1 block text-[11.5px] leading-snug text-muted">{t.hint}</span>
                </span>
              ) : (
                <span className="home-block-label text-center">{t.label}</span>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
