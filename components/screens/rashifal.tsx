"use client";

import { useEffect, useState } from "react";
import { WhatsappLogo } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { langInfo, type AppLang } from "@/lib/i18n/langs";
import { RASHIS, isPeriod, parseRashi, periodWindow, rangeLabel, type Period } from "@/lib/rashifal";
import { richParagraphs } from "@/lib/explain";
import { shareToWhatsApp } from "@/lib/share";

interface Reading {
  rashi: string; period: Period; key: string; lang: AppLang; content: string;
  range: { from: string; to: string };
}

const TABS: { id: Period; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

// Readings already fetched this session: flipping back to a tab or a rashi
// shows it at once instead of asking the server again.
const seen = new Map<string, Reading>();

/** WhatsApp marks bold with single stars. */
const forWhatsApp = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "*$1*");

export function RashifalScreen() {
  const { back, profile, uiLang, screen, haptic } = useApp();
  const locale = langInfo(uiLang).bcp47;

  // Another screen may open a given rashi and period; otherwise the user's own
  // rashi (the profile can arrive after this mounts), and Mesha without one.
  const param = screen.params?.rashi;
  const fromParams = param == null ? null : parseRashi(String(param));
  const [picked, setPicked] = useState<number | null>(null);
  const rashi = picked ?? fromParams ?? parseRashi(profile?.rashi) ?? 0;
  const own = parseRashi(profile?.rashi);
  const askedPeriod = screen.params?.period;
  const [period, setPeriod] = useState<Period>(isPeriod(askedPeriod) ? askedPeriod : "daily");

  const id = `${rashi}|${period}|${uiLang}`;
  const [result, setResult] = useState<{ id: string; reading?: Reading; failed?: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const hit = seen.get(id);
    if (hit) { setResult({ id, reading: hit }); return; }
    const ac = new AbortController();
    const q = new URLSearchParams({ rashi: String(rashi), period, lang: uiLang });
    fetch(`/api/rashifal?${q}`, { signal: ac.signal })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.content) throw new Error("unavailable");
        seen.set(id, d as Reading);
        setResult({ id, reading: d as Reading });
      })
      .catch(() => { if (!ac.signal.aborted) setResult({ id, failed: true }); });
    return () => ac.abort();
  }, [id, rashi, period, uiLang, attempt]);

  // Only what belongs to the current choice is shown; anything else is in flight.
  const current = result?.id === id ? result : null;
  const reading = current?.reading ?? null;
  const failed = !!current?.failed;
  const loading = !reading && !failed;

  // The range shows straight away from this device's clock; the server's wins once it answers.
  const w = periodWindow(period, new Date());
  const range = rangeLabel(period, reading?.range.from ?? w.from, reading?.range.to ?? w.to, locale);
  const r = RASHIS[rashi];

  const share = () => {
    if (!reading) return;
    haptic(8);
    shareToWhatsApp(`${r.glyph} ${r.sa} (${r.en}) · ${range}\n\n${forWhatsApp(reading.content)}`);
  };

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Rashifal"
        subtitle="Daily, weekly, monthly and yearly, for all 12 rashis"
        onBack={back}
        art="/home/ticker/nakshatra.webp"
        gradient="linear-gradient(135deg, #3A2A6E 0%, #1B1240 100%)"
        shadow="rgba(27,18,64,0.30)"
      />

      <div className="lg:mx-auto lg:max-w-3xl">
        {/* period */}
        <div className="gutter pt-4">
          <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Period">
            {TABS.map((t) => {
              const on = t.id === period;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => { haptic(5); setPeriod(t.id); }}
                  className={cx("rounded-lg border py-2 text-[12.5px] font-medium transition-colors lg:text-[13px]", on ? "text-white" : "text-ink")}
                  style={{ background: on ? "var(--icon-ink)" : "transparent", borderColor: on ? "transparent" : "var(--tile-line)" }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* rashi picker: 4 × 3 on a phone, 6 × 2 from tablet up */}
        <div className="gutter pt-4">
          <h2 className="section-title mb-2">Choose a rashi</h2>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
            {RASHIS.map((x) => {
              const on = x.index === rashi;
              return (
                <button
                  key={x.index}
                  onClick={() => { haptic(5); setPicked(x.index); }}
                  aria-pressed={on}
                  className="relative min-w-0 rounded-lg border px-1 pb-2 pt-1.5 text-center transition-colors"
                  style={{
                    background: on ? "var(--surface-2)" : "var(--surface)",
                    borderColor: on ? "var(--bhagwa)" : "var(--line-card)",
                  }}
                >
                  <span translate="no" aria-hidden className="block text-[22px] leading-[1.25]" style={{ color: on ? "var(--bhagwa)" : "var(--icon-ink)" }}>
                    {x.glyph}
                  </span>
                  <span className="block truncate text-[12px] font-medium text-ink">{x.sa}</span>
                  <span className="block truncate text-[10.5px] text-muted">{x.en}</span>
                  {own === x.index && (
                    <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full" style={{ background: "var(--bhagwa)" }} aria-label="Your rashi" />
                  )}
                </button>
              );
            })}
          </div>
          {own !== null && <p className="mt-1.5 text-[11px] text-muted">The dot marks your rashi.</p>}
        </div>

        {/* the reading */}
        <section className="gutter pt-5" aria-live="polite">
          <div className="rounded-xl border p-4" style={{ borderColor: "var(--line-card)" }}>
            <div className="flex items-start gap-3">
              <span translate="no" aria-hidden className="text-[30px] leading-none" style={{ color: "var(--bhagwa)" }}>{r.glyph}</span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[17px] leading-tight text-ink">
                  {r.sa} <span className="text-[13px] text-muted">{r.en}</span>
                </h2>
                <p className="mt-0.5 text-[12px] text-muted tnum" translate="no">{range}</p>
              </div>
            </div>

            {loading && (
              <div className="mt-4 space-y-2" aria-label="Loading">
                {[100, 94, 97, 70].map((wd, i) => (
                  <div key={i} className="h-3 rounded shimmer" style={{ width: `${wd}%`, background: "var(--surface-2)" }} />
                ))}
                <p className="pt-1 text-[11px] text-muted">Reading the sky for this period…</p>
              </div>
            )}

            {failed && (
              <div className="mt-4">
                <p className="text-[13px] text-ink">The reading could not be prepared just now.</p>
                <p className="mt-0.5 text-[11.5px] text-muted">Please try again in a moment.</p>
                <button
                  onClick={() => { haptic(5); setResult(null); setAttempt((n) => n + 1); }}
                  className="mt-3 rounded-lg btn-ghost px-4 py-2 text-[12.5px] font-medium"
                >
                  Try again
                </button>
              </div>
            )}

            {reading && (
              <div className="mt-3.5 measure space-y-3 text-[14px] leading-relaxed text-ink" translate="no" lang={langInfo(reading.lang).bcp47}>
                {richParagraphs(reading.content).map((p, i) => (
                  <p key={i}>
                    {p.map((part, j) => part.bold
                      ? <span key={j} className="font-medium" style={{ color: "var(--icon-ink)" }}>{part.text}</span>
                      : <span key={j}>{part.text}</span>)}
                  </p>
                ))}
              </div>
            )}
          </div>

          {reading && (
            <button
              onClick={share}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-medium text-white lg:mx-auto lg:max-w-[320px]"
              style={{ background: "#25D366" }}
            >
              <WhatsappLogo size={17} weight="fill" /> Share on WhatsApp
            </button>
          )}

          <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <Iconify icon="solar:planet-2-bold-duotone" width={14} className="mt-px shrink-0" style={{ color: "var(--bhagwa)" }} />
            <span>Written from the real positions of the grahas for this period, counted from the rashi you chose. A general reading for everyone of this rashi, not a personal chart.</span>
          </p>
        </section>
      </div>
    </div>
  );
}
