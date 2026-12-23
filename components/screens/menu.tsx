"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { DevotionalIllustration, Logomark, ScreenHeader, cx } from "../ui";
import { Iconify } from "../iconify";
import { NAV, NAV_ORDER, navEntries } from "../nav-map";
import { isIosApp } from "@/lib/platform";
import { LANGS } from "@/lib/i18n/langs";

/**
 * The map of the app.
 *
 * Home is a scroll: today's panchang, a verse, a few shortcuts. This is the
 * directory — every screen, grouped, each with a line saying what it does. The
 * two are not duplicates; one is what today looks like, the other is where
 * things are. Both read from the same nav map, so neither can drift.
 */
export function MenuScreen() {
  const { back, go, haptic, uiLang, setLang } = useApp();
  const ios = isIosApp();

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <ScreenHeader title="Menu" onBack={back} />

      {/* No boxed section cards — each tab name is just a heading and its
          sub-topics run under it, straight on the ground with a hairline
          between rows. Grouped, but not one common list and not walled cards. */}
      {NAV_ORDER.map((id) => {
        const group = NAV[id];
        return (
          <div key={id} className="gutter pt-4">
            <h3 className="section-title mb-1">{group.title}</h3>
            <div>
              {navEntries(group, ios).map((e, i) => (
                <button
                  key={`${e.label}-${i}`}
                  onClick={() => { haptic(6); go(e.to, e.params); }}
                  className="flex w-full items-center gap-3 border-t border-[var(--line)] px-1 py-2.5 text-left transition-colors first:border-t-0 hover:bg-[var(--surface-2)]"
                >
                  {e.art ? (
                    <DevotionalIllustration name={e.art} alt="" className="h-9 w-9 shrink-0" />
                  ) : (
                    <Iconify icon={e.icon} width={19} height={19} className="shrink-0 text-[var(--icon-ink)]" />
                  )}
                  <span className="flex-1 text-[12.5px] font-medium leading-tight text-ink">{e.label}</span>
                  <CaretRight size={13} className="shrink-0 text-ink" />
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {/* language — every content screen reads this preference. English and
          Hindi first, as before; the five newer languages translate the
          interface and the AI replies (lib/i18n). Each name is shown in its
          own script and never translated. */}
      <div className="gutter pt-4">
        <h3 className="section-title mb-1">Language</h3>
        <div className="mt-2 rounded-2xl p-1.5" style={{ background: "var(--surface-2)" }} translate="no">
          <div className="grid grid-cols-2 gap-2">
            {LANGS.slice(0, 2).map((l) => (
              <button
                key={l.code}
                onClick={() => { haptic(6); setLang(l.code); }}
                aria-pressed={uiLang === l.code}
                style={uiLang === l.code ? { background: "#5B2EA6" } : undefined}
                className={cx("rounded-xl py-2.5 text-[13.5px] font-medium transition-colors", uiLang === l.code ? "text-white" : "text-ink")}
              >
                {l.native}
              </button>
            ))}
          </div>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {LANGS.slice(2).map((l) => (
              <button
                key={l.code}
                onClick={() => { haptic(6); setLang(l.code); }}
                aria-pressed={uiLang === l.code}
                aria-label={l.english}
                style={uiLang === l.code ? { background: "#5B2EA6" } : undefined}
                className={cx("rounded-xl px-0.5 py-2.5 text-[12.5px] font-medium transition-colors", uiLang === l.code ? "text-white" : "text-ink")}
              >
                {l.native}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 gutter pb-2 pt-5 text-[11px] text-ink">
        <Logomark size={13} className="text-[var(--bhagwa)]" /> Divasya, Spiritual Journey
      </div>
    </div>
  );
}
