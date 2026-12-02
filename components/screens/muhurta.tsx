"use client";

import { useEffect, useState } from "react";
import { useApp } from "../app-context";
import { cx, FilterChips } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { PremiumGate } from "../premium-gate";
import { authHeaders } from "@/lib/premium-client";
import { useUserCoords } from "@/lib/user-coords";

// The engine's activities, by its own ids.
const ACTIVITIES = [
  { id: "marriage", label: "Marriage" },
  { id: "griha_pravesh", label: "Griha Pravesh" },
  { id: "vehicle", label: "Vehicle purchase" },
  { id: "business", label: "New business" },
  { id: "mundan", label: "Mundan" },
  { id: "naamkaran", label: "Naamkaran" },
];
const RANGES = [
  { id: "30", label: "30 days" },
  { id: "60", label: "60 days" },
  { id: "90", label: "90 days" },
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The panchang engine's reasons, in the words shown to the person.
const REASON: Record<string, { text: string; good: boolean }> = {
  "auspicious nakshatra": { text: "The nakshatra suits this activity", good: true },
  "Rikta tithi (avoid)": { text: "Rikta tithi", good: false },
  "Amavasya": { text: "Amavasya", good: false },
  "inauspicious yoga": { text: "The yoga is not favourable", good: false },
  "Bhadra (Vishti karana)": { text: "Bhadra (Vishti karana)", good: false },
  "Tuesday less ideal": { text: "Tuesday is less ideal for this", good: false },
};

interface Result {
  date: string;
  weekday: number;
  score: number;
  rating: "excellent" | "good";
  tithi: { number: number; name: string };
  nakshatra: { index: number; name: string };
  yoga: string;
  reasons: string[];
  tara: { count: number; tara: number; name: string; good: boolean };
  chandra: { house: number; good: boolean };
}
interface MuhurtaData {
  janma: { nakshatra: string; rashi: string; approximate: boolean; birthPlaceFound: boolean };
  results: Result[];
  avoidCount: number;
  daysChecked: number;
}

const niceDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export function MuhurtaScreen() {
  const { back } = useApp();
  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Muhurta Finder"
        subtitle="Good dates chosen from your own chart"
        onBack={back}
        art="/home/tools/festivals.webp"
        gradient="linear-gradient(135deg, #1E5A45 0%, #0C2C22 100%)"
        shadow="rgba(12,44,34,0.30)"
      />
      <PremiumGate product="muhurta">
        <Finder />
      </PremiumGate>
    </div>
  );
}

function Finder() {
  const { profile, user, go, haptic } = useApp();
  const coords = useUserCoords();
  const [activity, setActivity] = useState("marriage");
  const [range, setRange] = useState("30");
  const [data, setData] = useState<MuhurtaData | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const dob = profile?.dob;
  useEffect(() => {
    if (!dob) return;
    let on = true;
    setBusy(true);
    setErr(null);
    (async () => {
      try {
        const r = await fetch("/api/muhurta", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await authHeaders()) },
          body: JSON.stringify({
            activity, days: Number(range),
            dob, tob: profile?.tob || null, place: profile?.birthplace || "",
            lat: coords.lat, lon: coords.lon, tz: coords.tz,
          }),
        });
        const d = await r.json().catch(() => ({}));
        if (!on) return;
        if (!r.ok) {
          setErr(r.status === 401 ? "Please sign in to use the Muhurta Finder."
            : r.status === 402 ? "The Muhurta Finder is a premium feature."
            : "Could not find muhurtas right now. Please try again.");
          setData(null);
        } else setData(d as MuhurtaData);
      } catch {
        if (on) setErr("Could not find muhurtas right now. Please try again.");
      } finally {
        if (on) setBusy(false);
      }
    })();
    return () => { on = false; };
  }, [activity, range, dob, profile?.tob, profile?.birthplace, coords.lat, coords.lon, coords.tz]);

  if (!dob) {
    return (
      <div className="gutter pt-5">
        <div className="rounded-2xl p-5 text-center" style={{ background: "var(--surface-2)", border: "1px solid var(--line-card)" }}>
          <Iconify icon="solar:user-id-bold-duotone" width={34} height={34} className="mx-auto text-[var(--bhagwa)]" />
          <div className="mt-2 font-display text-[15px] text-ink">Your birth details are needed</div>
          <p className="mx-auto mt-1 max-w-[34ch] text-[12.5px] leading-snug text-muted">
            {user
              ? "Muhurtas here are chosen from your own Kundli. Add your date, time and place of birth in your profile."
              : "Muhurtas here are chosen from your own Kundli. Sign in and add your date, time and place of birth."}
          </p>
          <button onClick={() => { haptic(8); go("profile"); }} className="mt-4 w-full rounded-xl py-2.5 text-[13.5px] font-medium btn-saffron">
            Open profile
          </button>
        </div>
      </div>
    );
  }

  const activityLabel = ACTIVITIES.find((a) => a.id === activity)?.label ?? "";

  return (
    <>
      <FilterChips chips={ACTIVITIES} active={activity} onSelect={(id) => { haptic(6); setActivity(id); }} />
      <FilterChips chips={RANGES} active={range} onSelect={(id) => { haptic(6); setRange(id); }} className="pt-2" />

      <div className="gutter pt-3">
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          <Iconify icon="solar:map-point-bold-duotone" width={15} height={15} className="shrink-0 text-[var(--bhagwa)]" />
          <span>{`Panchang for ${coords.label}`}</span>
        </p>
        {data && (
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
            <Iconify icon="solar:moon-stars-bold-duotone" width={15} height={15} className="shrink-0 text-[var(--bhagwa)]" />
            <span>{`Your janma nakshatra ${data.janma.nakshatra}, rashi ${data.janma.rashi}`}</span>
          </p>
        )}
        {data?.janma.approximate && (
          <p className="mt-1 text-[11px] text-muted">Birth time not given: your nakshatra is read for noon and may be a neighbour.</p>
        )}
      </div>

      {err && <div className="gutter-m mt-3 rounded-2xl border border-[var(--tile-line)] p-3 text-center text-[11.5px] text-muted">{err}</div>}
      {busy && !data && <div className="mt-16 text-center text-[13px] text-muted">{`Reading the panchang for the next ${range} days…`}</div>}

      {data && (
        <div className={cx("gutter pt-4 transition-opacity", busy && "opacity-50")}>
          <h3 className="section-title mb-2.5 lg:text-[16px]">{`Best days for ${activityLabel}`}</h3>
          {data.results.length === 0 && (
            <p className="rounded-xl border border-[var(--line-strong)] p-3.5 text-[12.5px] text-muted">
              No strongly favourable day in this range. Try a longer range.
            </p>
          )}
          <div className="grid gap-2.5 lg:grid-cols-2">
            {data.results.map((r) => <DayCard key={r.date} r={r} />)}
          </div>
          {data.avoidCount > 0 && (
            <p className="mt-3 flex items-start gap-1.5 text-[12px] text-muted">
              <Iconify icon="solar:danger-circle-bold-duotone" width={15} height={15} className="mt-px shrink-0 text-[var(--avoid)]" />
              <span>{`${data.avoidCount} of ${data.daysChecked} days in this range are best avoided for this.`}</span>
            </p>
          )}
          <p className="mt-3 text-[10.5px] leading-snug text-muted">
            Scored from the day&apos;s tithi, nakshatra, yoga and karana at your location, with Tara bala and Chandra bala from your Kundli. For a major ceremony, a family priest can fix the exact time.
          </p>
        </div>
      )}
    </>
  );
}

function DayCard({ r }: { r: Result }) {
  const excellent = r.rating === "excellent";
  const base = r.reasons.filter((x) => !x.startsWith("Tara bala") && !x.startsWith("Chandra bala"));
  const lines: { text: string; good: boolean }[] = [
    ...base.map((x) => REASON[x] ?? { text: x, good: true }),
    { text: r.tara.good ? `Tara bala: ${r.tara.name}, favourable` : `Tara bala: ${r.tara.name}, unfavourable`, good: r.tara.good },
    {
      text: r.chandra.house === 8
        ? "Chandra bala: Moon in your 8th house (Chandrashtama)"
        : r.chandra.good ? `Chandra bala: Moon in house ${r.chandra.house} from your rashi, favourable` : `Chandra bala: Moon in house ${r.chandra.house} from your rashi, unfavourable`,
      good: r.chandra.good,
    },
  ];
  return (
    <div className="rounded-xl border border-[var(--line-strong)] p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-display text-[16px] tnum text-ink">{niceDate(r.date)}</div>
          <div className="text-[12px] text-muted">{WEEKDAYS[r.weekday]}</div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="tnum text-[12px] text-muted">{`${r.score}/100`}</span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
            style={excellent ? { background: "var(--good)", color: "#fff" } : { color: "var(--good)", border: "1px solid var(--good)" }}
          >
            {excellent ? "Excellent" : "Good"}
          </span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-[var(--ink-dim)]">
        <span>{`Tithi: ${r.tithi.name}`}</span>
        <span>{`Nakshatra: ${r.nakshatra.name}`}</span>
        {r.yoga && <span>{`Yoga: ${r.yoga}`}</span>}
      </div>
      <ul className="mt-2 space-y-1">
        {lines.map((l) => (
          <li key={l.text} className="flex items-start gap-1.5 text-[12px] leading-snug text-ink">
            <Iconify
              icon={l.good ? "solar:check-circle-bold-duotone" : "solar:minus-circle-bold-duotone"}
              width={15}
              height={15}
              className="mt-px shrink-0"
              style={{ color: l.good ? "var(--good)" : "var(--avoid)" }}
            />
            <span>{l.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
