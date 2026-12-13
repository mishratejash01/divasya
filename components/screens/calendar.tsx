"use client";

// The Hindu calendar: a month grid (Sunday first) for the person's own place,
// read in the regional reckoning they choose, a detail panel for the tapped
// date, and a search over upcoming vrats and festivals. Every time is shown in
// the calendar's own zone, so a day reads the same wherever it is opened.

import { useEffect, useMemo, useRef, useState } from "react";
import { CaretLeft, CaretRight, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx, FilterChips } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { useUserCoords } from "@/lib/user-coords";
// Types only: the engine behind them is server-side.
import {
  SYSTEMS, isSystem,
  type CalDay, type CalMonth, type CalObservance, type NamedSpan, type RegionalSystem, type SearchHit, type TithiSpan,
} from "@/lib/calendar/types";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SYSTEM_KEY = "divasya:calendar:system";
// The interface language is the best first guess at a tradition.
const SYSTEM_FOR_LANG: Record<string, RegionalSystem> = { ta: "tamil", te: "telugu", kn: "kannada", mr: "marathi" };

const parts = (iso: string) => iso.split("-").map(Number) as [number, number, number];
const niceDate = (iso: string) => { const [y, m, d] = parts(iso); return `${d} ${MON[m - 1]} ${y}`; };
const shortDate = (iso: string) => { const [, m, d] = parts(iso); return `${d} ${MON[m - 1]}`; };
/** The same date as separate text pieces, so the weekday and month names translate. */
function LongDate({ iso, wd }: { iso: string; wd: number }) {
  const [y, m, d] = parts(iso);
  return <>{WEEKDAYS[wd]}, {d} {MONTHS[m - 1]} {y}</>;
}

/** The civil date of an instant in tz, "YYYY-MM-DD". */
const dateIn = (ms: number | string, tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const timeIn = (iso: string | null, tz: string) =>
  iso ? new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "—";
/** A time, with the date in front when it falls on another civil day than `day`. */
const stamp = (iso: string, day: string, tz: string) => {
  const d = dateIn(iso, tz);
  return d === day ? timeIn(iso, tz) : `${shortDate(d)}, ${timeIn(iso, tz)}`;
};
const tithiLabel = (t: TithiSpan) =>
  t.num === 15 || t.num === 30 ? t.name : `${t.paksha === "shukla" ? "Shukla" : "Krishna"} ${t.name}`;

function initialSystem(uiLang: string): RegionalSystem {
  try {
    const s = localStorage.getItem(SYSTEM_KEY);
    if (isSystem(s)) return s;
  } catch {}
  return SYSTEM_FOR_LANG[uiLang] ?? "north";
}

export function CalendarScreen() {
  const { back, screen, haptic, uiLang } = useApp();
  const coords = useUserCoords();
  const { tz } = coords;
  const today = dateIn(Date.now(), tz);

  const params = screen.params ?? {};
  const paramSearch = typeof params.search === "string" ? params.search : "";
  const paramDate = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;

  const [system, setSystem] = useState<RegionalSystem>(() => initialSystem(uiLang));
  const [ym, setYm] = useState(() => { const [y, m] = parts(paramDate ?? today); return { y, m }; });
  const [selected, setSelected] = useState<string>(paramDate ?? today);
  const [data, setData] = useState<CalMonth | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(paramSearch);
  const detailRef = useRef<HTMLDivElement>(null);

  const chooseSystem = (s: string) => {
    if (!isSystem(s)) return;
    haptic(6);
    setSystem(s);
    try { localStorage.setItem(SYSTEM_KEY, s); } catch {}
  };

  useEffect(() => {
    let on = true;
    setBusy(true);
    setErr(null);
    const q = new URLSearchParams({
      year: String(ym.y), month: String(ym.m), system,
      lat: String(coords.lat), lon: String(coords.lon), tz: coords.tz,
    });
    fetch(`/api/calendar?${q}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!on) return;
        if (!r.ok || !d?.days) { setErr("Could not compute this month. Please try again."); return; }
        setData(d as CalMonth);
      })
      .catch(() => { if (on) setErr("Could not compute this month. Please try again."); })
      .finally(() => { if (on) setBusy(false); });
    return () => { on = false; };
  }, [ym.y, ym.m, system, coords.lat, coords.lon, coords.tz]);

  // The data on screen may still be the previous month while the next loads.
  const shown = data && data.year === ym.y && data.month === ym.m ? data : null;
  const day = shown?.days.find((d) => d.date === selected) ?? null;

  const shiftMonth = (n: number) => {
    haptic(6);
    const t = ym.y * 12 + (ym.m - 1) + n;
    const y = Math.floor(t / 12), m = (t % 12) + 1;
    setYm({ y, m });
    const [ty, tm] = parts(today);
    setSelected(ty === y && tm === m ? today : `${y}-${String(m).padStart(2, "0")}-01`);
  };
  const openDate = (iso: string) => {
    const [y, m] = parts(iso);
    setYm({ y, m });
    setSelected(iso);
  };
  const pick = (iso: string) => {
    haptic(6);
    setSelected(iso);
    // On a phone the detail sits under the grid; bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  const searching = query.trim().replace(/[^a-z]/gi, "").length >= 3;
  const [ty, tm] = parts(today);
  const onThisMonth = ty === ym.y && tm === ym.m;
  const sys = SYSTEMS.find((s) => s.id === system)!;

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Hindu Calendar"
        subtitle="The month at a glance, every date explained"
        onBack={back}
        art="/home/tools/festivals.webp"
        gradient="linear-gradient(135deg, #5B2A86 0%, #2A1145 100%)"
        shadow="rgba(42,17,69,0.30)"
      />

      <div className="gutter pt-3">
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          <Iconify icon="solar:map-point-bold-duotone" width={15} height={15} className="shrink-0 text-[var(--bhagwa)]" />
          <span>{`Calculated for ${coords.label}`}</span>
        </p>
        <label className="mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2.5" style={{ borderColor: "var(--line-strong)" }}>
          <MagnifyingGlass size={18} className="shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Ekadashi, Purnima, Diwali…"
            aria-label="Search vrats and festivals"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
            enterKeyHint="search"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="shrink-0 text-muted">
              <X size={18} />
            </button>
          )}
        </label>
      </div>

      <FilterChips chips={SYSTEMS} active={system} onSelect={chooseSystem} />
      <p className="gutter pt-1.5 text-[11.5px] text-muted">{sys.hint}</p>

      {searching ? (
        <SearchResults
          query={query.trim()} system={system} coords={coords} today={today}
          onOpen={(iso) => { haptic(6); setQuery(""); openDate(iso); }}
        />
      ) : (
        <div className="gutter pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
          <div className="min-w-0">
            <MonthBar
              y={ym.y} m={ym.m} data={shown}
              onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)}
              onToday={onThisMonth ? null : () => { haptic(6); openDate(today); }}
            />
            {err && !shown && (
              <div className="mt-3 rounded-xl border border-[var(--line-strong)] p-3 text-center text-[12px] text-muted">{err}</div>
            )}
            <Grid
              y={ym.y} m={ym.m} data={shown} busy={busy} today={today} selected={selected}
              solar={shown?.system === "tamil" || shown?.system === "malayalam"} onPick={pick}
            />
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><Dot color="var(--bhagwa)" />Vrat or observance</span>
              <span className="flex items-center gap-1.5"><Dot color="var(--icon-ink)" />Festival</span>
              <span className="flex items-center gap-1.5"><Moon full />Purnima</span>
              <span className="flex items-center gap-1.5"><Moon />Amavasya</span>
            </div>
          </div>

          {/* phone: grid, then the date, then the month's list; desktop: the date beside both */}
          <div ref={detailRef} className="scroll-mt-24 pt-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-0">
            {day && shown ? (
              <Detail day={day} tz={shown.tz} system={shown.system} onOpen={openDate} />
            ) : (
              !err && <div className="py-10 text-center text-[13px] text-muted">Reading the sky for this month…</div>
            )}
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            {shown && <MonthList data={shown} selected={selected} onPick={pick} />}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- month header

function MonthBar({ y, m, data, onPrev, onNext, onToday }: {
  y: number; m: number; data: CalMonth | null;
  onPrev: () => void; onNext: () => void; onToday: (() => void) | null;
}) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onPrev} aria-label="Previous month" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--line-strong)] text-ink">
        <CaretLeft size={18} />
      </button>
      <div className="min-w-0 flex-1 text-center">
        <div className="font-display text-[18px] leading-tight text-ink">{MONTHS[m - 1]} {y}</div>
        <div className="mt-0.5 truncate text-[11.5px] text-muted">
          {data ? <>{data.header.months.map((mn, k) => <span key={k}>{mn}{" · "}</span>)}<span>{data.header.era}</span></> : " "}
        </div>
      </div>
      <button onClick={onNext} aria-label="Next month" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--line-strong)] text-ink">
        <CaretRight size={18} />
      </button>
      {onToday && (
        <button onClick={onToday} className="shrink-0 rounded-lg px-3 py-2 text-[12px] font-medium btn-saffron">Today</button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- grid

const Dot = ({ color }: { color: string }) => (
  <span className="inline-block h-[6px] w-[6px] shrink-0 rounded-full" style={{ background: color }} />
);
const Moon = ({ full }: { full?: boolean }) => (
  <span
    className="inline-block h-[9px] w-[9px] shrink-0 rounded-full"
    style={full ? { background: "#E9B949", border: "1px solid #C99A2E" } : { background: "#3A3833", border: "1px solid #3A3833" }}
  />
);

function Grid({ y, m, data, busy, today, selected, solar, onPick }: {
  y: number; m: number; data: CalMonth | null; busy: boolean; today: string; selected: string;
  solar: boolean; onPick: (iso: string) => void;
}) {
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // Sunday first
  const byDate = useMemo(() => new Map((data?.days ?? []).map((d) => [d.date, d])), [data]);
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: n }, (_, i) => `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <div className={cx("mt-3 overflow-hidden rounded-xl border border-[var(--line-strong)] transition-opacity", busy && "opacity-60")}>
      <div className="grid grid-cols-7 text-center text-[11px] text-muted" style={{ background: "var(--surface-2)" }}>
        {WD_SHORT.map((w, i) => (
          <div key={w} className={cx("py-2", i === 0 && "text-[var(--avoid)]")}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((iso, i) => {
          const top = "border-t border-[var(--line)]";
          const left = i % 7 ? "border-l border-[var(--line)]" : "";
          if (!iso) return <div key={`b${i}`} className={cx(top, left, "min-h-[64px] lg:min-h-[92px]")} style={{ background: "rgba(0,0,0,0.015)" }} />;
          const d = byDate.get(iso);
          return <Cell key={iso} iso={iso} d={d} today={iso === today} on={iso === selected} solar={solar} className={cx(top, left)} onPick={onPick} />;
        })}
      </div>
    </div>
  );
}

function Cell({ iso, d, today, on, solar, className, onPick }: {
  iso: string; d: CalDay | undefined; today: boolean; on: boolean; solar: boolean; className: string;
  onPick: (iso: string) => void;
}) {
  const num = parts(iso)[2];
  const obs = d?.observances.filter((o) => o.on === "observed") ?? [];
  const fest = d?.festivals ?? [];
  const purnima = d?.tithi.num === 15, amavasya = d?.tithi.num === 30;
  const first = fest[0]?.name ?? obs[0]?.name;
  return (
    <button
      onClick={() => onPick(iso)}
      aria-label={iso}
      aria-pressed={on}
      className={cx("relative flex min-h-[64px] flex-col items-stretch px-[3px] pb-1.5 pt-1 text-left lg:min-h-[92px] lg:px-2 lg:pt-1.5", className)}
      style={{
        background: fest.length ? "var(--surface-2)" : undefined,
        boxShadow: on ? "inset 0 0 0 1.5px var(--bhagwa)" : undefined,
      }}
    >
      <span className="flex items-start justify-between gap-0.5">
        <span
          className={cx("grid h-[22px] min-w-[22px] place-items-center rounded-full px-1 text-[13.5px] tnum lg:text-[15px]",
            today ? "font-medium text-white" : d?.weekday === 0 ? "text-[var(--avoid)]" : "text-ink")}
          style={today ? { background: "var(--bhagwa)" } : undefined}
        >
          {num}
        </span>
        {solar && d?.regional.day != null && (
          <span className="pt-0.5 text-[9.5px] tnum text-muted">{d.regional.day}</span>
        )}
      </span>
      {d && (
        <span className="mt-0.5 flex items-center gap-1">
          {(purnima || amavasya) && <Moon full={purnima} />}
          <span className="min-w-0 truncate text-[9px] leading-tight text-muted lg:text-[11px]">{d.tithi.name}</span>
        </span>
      )}
      {/* a desktop cell has room for the day's first event by name */}
      {first && <span className="mt-0.5 hidden truncate text-[11px] leading-tight text-ink lg:block">{first}</span>}
      <span className="mt-auto flex items-center gap-[3px] pt-1">
        {obs.slice(0, 3).map((o) => <Dot key={o.id} color="var(--bhagwa)" />)}
        {fest.slice(0, 2).map((f) => <Dot key={f.id} color="var(--icon-ink)" />)}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- the month's dates

function MonthList({ data, selected, onPick }: { data: CalMonth; selected: string; onPick: (iso: string) => void }) {
  const rows = data.days.flatMap((d) => [
    ...d.festivals.map((f) => ({ date: d.date, wd: d.weekday, name: f.name, festival: true, key: `f${f.id}` })),
    ...d.observances.filter((o) => o.on === "observed").map((o) => ({ date: d.date, wd: d.weekday, name: o.name, festival: false, key: `o${o.id}${d.date}` })),
  ]);
  if (!rows.length) return null;
  return (
    <div className="pt-5">
      <h3 className="section-title mb-2.5 lg:text-[16px]">Vrats and festivals this month</h3>
      <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
        {rows.map((r, i) => (
          <button
            key={r.key}
            onClick={() => onPick(r.date)}
            className={cx("flex w-full items-center gap-3 px-3.5 py-2.5 text-left", i > 0 && "border-t border-[var(--line)]")}
            style={{ background: r.date === selected ? "var(--surface-2)" : undefined }}
          >
            <span className="w-[52px] shrink-0 text-[12px] tnum text-muted">{shortDate(r.date)}</span>
            <span className="w-[34px] shrink-0 text-[12px] text-muted">{WD_SHORT[r.wd]}</span>
            <Dot color={r.festival ? "var(--icon-ink)" : "var(--bhagwa)"} />
            <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{r.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one date

function Detail({ day, tz, system, onOpen }: { day: CalDay; tz: string; system: RegionalSystem; onOpen: (iso: string) => void }) {
  const r = day.regional;
  const solar = system === "tamil" || system === "malayalam";
  const sysLabel = SYSTEMS.find((s) => s.id === system)!.label;
  const span = (s: { start: string; end: string }) => `${stamp(s.start, day.date, tz)} – ${stamp(s.end, day.date, tz)}`;

  return (
    <div className="rounded-xl border p-3.5 lg:p-4" style={{ borderColor: "var(--line-card)" }}>
      <div className="font-display text-[17px] leading-tight text-ink"><LongDate iso={day.date} wd={day.weekday} /></div>
      <div className="mt-1 text-[12.5px] text-muted">
        {/* names as their own text, so each one can be translated */}
        {solar ? <>{r.month} {r.day}</> : <>{r.month} month</>}
        <span> · </span>
        <span>{tithiLabel(day.tithi)}</span>
      </div>

      {(day.festivals.length > 0 || day.observances.length > 0) && (
        <div className="mt-3 flex flex-col gap-2">
          {day.festivals.map((f) => (
            <div key={f.id} className="rounded-lg p-3" style={{ background: "var(--surface-2)" }}>
              <div className="flex items-center gap-2">
                <Iconify icon="solar:confetti-bold-duotone" width={17} height={17} className="shrink-0 text-[var(--icon-ink)]" />
                <span className="text-[14px] font-medium text-ink">{f.name}</span>
              </div>
              {f.about && <p className="mt-1 text-[12.5px] leading-snug text-muted">{f.about}</p>}
              {f.muhurat && <p className="mt-1 text-[12px] leading-snug text-ink">{f.muhurat}</p>}
            </div>
          ))}
          {day.observances.map((o) => <Observance key={`${o.id}${o.on}`} o={o} tz={tz} onOpen={onOpen} />)}
        </div>
      )}

      {/* sun and moon */}
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {[
          { label: "Sunrise", v: day.sunrise, icon: "solar:sunrise-bold-duotone" },
          { label: "Sunset", v: day.sunset, icon: "solar:sunset-bold-duotone" },
          { label: "Moonrise", v: day.moonrise, icon: "solar:moon-stars-bold-duotone" },
          { label: "Moonset", v: day.moonset, icon: "solar:moon-sleep-bold-duotone" },
        ].map((x) => (
          <div key={x.label} className="min-w-0 rounded-lg px-1.5 py-2 text-center" style={{ background: "var(--surface-2)" }}>
            <Iconify icon={x.icon} width={18} height={18} className="mx-auto text-[var(--bhagwa)]" />
            <div className="mt-1 text-[10.5px] text-muted">{x.label}</div>
            <div className="text-[12px] tnum text-ink">{x.v ? timeIn(x.v, tz) : "—"}</div>
          </div>
        ))}
      </div>
      {!day.moonrise && <p className="mt-1.5 text-[11px] text-muted">The moon does not rise on this date; it rises after midnight.</p>}

      {/* the five limbs, each with every span touching sunrise to next sunrise */}
      <h3 className="section-title mt-4 mb-2">Panchang</h3>
      <p className="-mt-1 mb-2 text-[11px] text-muted">From this sunrise to the next. Times not on this date carry their date.</p>
      <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <tbody>
            <Limb label="Tithi" rows={day.tithis.map((t) => ({ name: tithiLabel(t), when: span(t) }))} first />
            <Limb label="Nakshatra" rows={day.nakshatras.map((s: NamedSpan) => ({ name: s.name, when: span(s) }))} />
            <Limb label="Yoga" rows={day.yogas.map((s) => ({ name: s.name, when: span(s) }))} />
            <Limb label="Karana" rows={day.karanas.map((s) => ({ name: s.name, when: span(s) }))} />
          </tbody>
        </table>
      </div>

      {/* month and year in every reckoning */}
      <h3 className="section-title mt-4 mb-2">Month and year</h3>
      <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <tbody>
            {[
              ...(system === "north" ? [] : [{ k: `${sysLabel} month`, v: solar ? `${r.month} ${r.day}` : r.month }]),
              { k: "Purnimanta month", v: `${day.masa.adhika ? "Adhika " : ""}${day.masa.purnimanta}` },
              { k: "Amanta month", v: `${day.masa.adhika ? "Adhika " : ""}${day.masa.amanta}` },
              { k: "Paksha", v: day.tithi.paksha === "shukla" ? "Shukla paksha" : "Krishna paksha" },
              { k: r.era, v: String(r.year) },
              ...(r.era !== "Vikram Samvat" ? [{ k: "Vikram Samvat", v: String(day.samvat.vikram) }] : []),
              ...(r.era !== "Shaka" && r.era !== "Shalivahana Shaka" ? [{ k: "Shaka", v: String(day.samvat.shaka) }] : []),
              { k: "Samvatsara", v: r.samvatsara ?? day.samvat.samvatsara },
            ].map((row, i) => (
              <tr key={row.k} className={i ? "border-t border-[var(--line)]" : ""}>
                <td className="w-[46%] px-3 py-2.5 text-muted">{row.k}</td>
                <td className="px-3 py-2.5 tnum text-ink">{row.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Limb({ label, rows, first }: { label: string; rows: { name: string; when: string }[]; first?: boolean }) {
  return (
    <tr className={first ? "" : "border-t border-[var(--line)]"}>
      <td className="w-[30%] px-3 py-2.5 align-top text-muted">{label}</td>
      <td className="px-3 py-2">
        {rows.map((x, i) => (
          <div key={i} className={i ? "mt-1.5" : ""}>
            <div className="text-ink">{x.name}</div>
            <div className="text-[11px] tnum text-muted">{x.when}</div>
          </div>
        ))}
      </td>
    </tr>
  );
}

function Observance({ o, tz, onOpen }: { o: CalObservance; tz: string; onOpen: (iso: string) => void }) {
  const kept = o.on === "observed";
  const day = kept ? o.observedOn : o.tithiDate;
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: kept ? "var(--line-card)" : "var(--line)" }}>
      <div className="flex items-center gap-2">
        <Iconify icon="solar:star-shine-bold-duotone" width={17} height={17} className={cx("shrink-0", kept ? "text-[var(--bhagwa)]" : "text-muted")} />
        <span className={cx("text-[14px] font-medium", kept ? "text-ink" : "text-muted")}>{o.name}</span>
      </div>
      {kept ? (
        <p className="mt-1 text-[12.5px] text-ink">
          {o.differs ? `Kept today. The tithi's own date is ${niceDate(o.tithiDate)}.` : "Kept today."}
        </p>
      ) : (
        <p className="mt-1 text-[12.5px] text-ink">
          <span>{`Today is the tithi's own date; it is kept on ${niceDate(o.observedOn)}.`}</span>{" "}
          <button onClick={() => onOpen(o.observedOn)} className="text-[var(--bhagwa)] underline underline-offset-2">Open that day</button>
        </p>
      )}
      <p className="mt-1 text-[11.5px] tnum text-muted">{`${tithiLabel(o.tithi)}: ${stamp(o.tithi.start, day, tz)} – ${stamp(o.tithi.end, day, tz)}`}</p>
      {kept && o.alt && (
        <p className="mt-1 text-[12px] text-ink">{`${o.alt.note}: ${niceDate(o.alt.date)}.`}</p>
      )}
      <p className="mt-1.5 text-[11px] leading-snug text-muted">{o.rule}</p>
    </div>
  );
}

// ---------------------------------------------------------------- search

function SearchResults({ query, system, coords, today, onOpen }: {
  query: string; system: RegionalSystem; coords: { lat: number; lon: number; tz: string };
  today: string; onOpen: (iso: string) => void;
}) {
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let on = true;
    setBusy(true);
    const q = new URLSearchParams({
      q: query, from: today, months: "12", system,
      lat: String(coords.lat), lon: String(coords.lon), tz: coords.tz,
    });
    // Wait for typing to settle before asking the server.
    const t = setTimeout(() => {
      fetch(`/api/calendar/search?${q}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { hits: SearchHit[] }) => { if (on) { setHits(d.hits); setErr(false); } })
        .catch(() => { if (on) setErr(true); })
        .finally(() => { if (on) setBusy(false); });
    }, 300);
    return () => { on = false; clearTimeout(t); };
  }, [query, system, coords.lat, coords.lon, coords.tz, today]);

  return (
    <div className="gutter pt-4">
      <h3 className="section-title mb-1 lg:text-[16px]">{hits && !busy ? `${hits.length} dates in the next 12 months` : "Searching the next 12 months…"}</h3>
      <p className="mb-2.5 text-[11.5px] text-muted">Tap a date to open it in the calendar.</p>
      {err && <div className="rounded-xl border border-[var(--line-strong)] p-3 text-center text-[12px] text-muted">Could not search right now. Please try again.</div>}
      {hits && hits.length === 0 && !busy && (
        <p className="rounded-xl border border-[var(--line-strong)] p-3.5 text-[12.5px] text-muted">
          Nothing by that name in the next 12 months. Try Ekadashi, Purnima, Amavasya, Pradosh, Sankashti, Shivaratri or a festival name.
        </p>
      )}
      {hits && hits.length > 0 && (
        <div className={cx("grid gap-2 transition-opacity lg:grid-cols-2", busy && "opacity-60")}>
          {hits.map((h) => {
            const [, m, d] = parts(h.date);
            return (
              <button
                key={`${h.kind}${h.id}${h.date}`}
                onClick={() => onOpen(h.date)}
                className="flex items-center gap-3 rounded-xl border p-3 text-left"
                style={{ borderColor: h.kind === "festival" ? "var(--line-card)" : "var(--line-strong)" }}
              >
                <span className="w-[46px] shrink-0 rounded-lg py-1.5 text-center" style={{ background: "var(--surface-2)" }}>
                  <span className="block text-[17px] leading-none tnum text-ink">{d}</span>
                  <span className="mt-0.5 block text-[10.5px] text-muted">{MON[m - 1]}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <Dot color={h.kind === "festival" ? "var(--icon-ink)" : "var(--bhagwa)"} />
                    <span className="truncate text-[14px] font-medium text-ink">{h.name}</span>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted">
                    {WEEKDAYS[h.weekday]}{h.regionalMonth ? <>{" · "}{h.regionalMonth}</> : null}
                  </span>
                  {h.tithi && <span className="block text-[11.5px] text-muted">{tithiLabel(h.tithi)}</span>}
                  {h.differs && h.tithiDate && (
                    <span className="block text-[11.5px] text-muted">{`The tithi's own date is ${niceDate(h.tithiDate)}`}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
