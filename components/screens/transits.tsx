"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "../app-context";
import { cx, FilterChips } from "../ui";
import { PageHeader } from "../page-header";
import { Planet } from "../planets";
import { Iconify } from "../iconify";
import { PremiumGate } from "../premium-gate";
import type { TransitEvent, TransitGrahaId, TransitWindow } from "@/lib/transits/index";
import {
  RASHI_NAMES, RASHI_EN, GRAHA_NAME, INGRESS_TEXT, SIGN_TEXT, HOUSE_TEXT, TONE_TEXT,
  RETRO_TEXT, DIRECT_TEXT, REMEDY, REMEDY_NOTE, pairText, parseRashi, houseFromMoon, gocharaSupportive,
} from "@/lib/transits/meanings";

const ORDER: TransitGrahaId[] = ["sun", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"];
// the first view stays short enough that the reading for your rashi is in reach
const FIRST_VIEW = 12;
const SLOW: TransitGrahaId[] = ["jupiter", "saturn", "rahu", "ketu"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const RANGES = [
  { id: "90", label: "3 months" },
  { id: "180", label: "6 months" },
  { id: "365", label: "1 year" },
];

const gName = (g: TransitGrahaId) => GRAHA_NAME[g].name;
const list = (gs: TransitGrahaId[]) => gs.map(gName).join(", ");

/** "2026-12-02" + "17:29" → "2 Dec, 5:29 pm" */
function when(dateIST: string, timeIST: string): string {
  const [, m, d] = dateIST.split("-").map(Number);
  const [h, mi] = timeIST.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${d} ${MON[m - 1]}, ${h12}:${String(mi).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
const shortDate = (dateIST: string) => {
  const [, m, d] = dateIST.split("-").map(Number);
  return `${d} ${MON[m - 1]}`;
};

// One card per moment in the list: an ingress with the yutis it makes or
// breaks, Rahu and Ketu moving together, a station, or an exact meeting.
type Item =
  | { id: string; type: "ingress"; at: string; dateIST: string; timeIST: string; moves: { graha: TransitGrahaId; fromSign: number; toSign: number; retrograde: boolean; joins: TransitGrahaId[]; leaves: TransitGrahaId[] }[] }
  | { id: string; type: "station"; at: string; dateIST: string; timeIST: string; graha: TransitGrahaId; direction: "retrograde" | "direct"; sign: number }
  | { id: string; type: "exact"; at: string; dateIST: string; timeIST: string; grahas: [TransitGrahaId, TransitGrahaId]; sign: number };

function toItems(events: TransitEvent[]): Item[] {
  const items: Item[] = [];
  const ingressAt = new Map<string, Extract<Item, { type: "ingress" }>>();
  for (const e of events) {
    const base = { at: e.at, dateIST: e.dateIST, timeIST: e.timeIST };
    if (e.kind === "ingress" || e.kind === "yuti-start" || e.kind === "yuti-end") {
      let it = ingressAt.get(e.at);
      if (!it) {
        it = { id: `i-${e.at}`, type: "ingress", ...base, moves: [] };
        ingressAt.set(e.at, it);
        items.push(it);
      }
      let mv = it.moves.find((m) => m.graha === e.graha);
      if (!mv) {
        mv = { graha: e.graha, fromSign: -1, toSign: -1, retrograde: false, joins: [], leaves: [] };
        it.moves.push(mv);
      }
      if (e.kind === "ingress") Object.assign(mv, { fromSign: e.fromSign, toSign: e.toSign, retrograde: e.retrograde });
      if (e.kind === "yuti-start") mv.joins = e.with;
      if (e.kind === "yuti-end") mv.leaves = e.with;
    } else if (e.kind === "station") {
      items.push({ id: `s-${e.graha}-${e.at}`, type: "station", ...base, graha: e.graha, direction: e.direction, sign: e.sign });
    } else {
      items.push({ id: `x-${e.grahas.join("-")}-${e.at}`, type: "exact", ...base, grahas: e.grahas, sign: e.sign });
    }
  }
  return items;
}

function Badge({ tone, children }: { tone: "good" | "avoid" | "accent" | "plain"; children: string }) {
  const c = tone === "good" ? "var(--good)" : tone === "avoid" ? "var(--avoid)" : tone === "accent" ? "var(--bhagwa)" : "var(--muted)";
  return (
    <span className="whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10.5px]" style={{ color: c, border: `1px solid ${c}` }}>
      {children}
    </span>
  );
}

export function TransitsScreen() {
  const { back, profile } = useApp();
  const [range, setRange] = useState("180");
  const [data, setData] = useState<TransitWindow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const profileRashi = parseRashi(profile?.rashi);
  const [rashi, setRashi] = useState<number>(profileRashi ?? 0);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => { if (profileRashi != null) setRashi(profileRashi); }, [profileRashi]);

  useEffect(() => {
    let on = true;
    setErr(null);
    fetch(`/api/transits?days=${range}`)
      .then((r) => r.json())
      .then((d) => { if (!on) return; if (d.error) setErr("Could not load the transits. Please try again."); else setData(d); })
      .catch(() => { if (on) setErr("Could not load the transits. Please try again."); });
    return () => { on = false; };
  }, [range]);

  const items = useMemo(() => (data ? toItems(data.events) : []), [data]);
  const [showAll, setShowAll] = useState(false);
  const shown = useMemo(() => (showAll ? items : items.slice(0, FIRST_VIEW)), [items, showAll]);
  const months = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const it of shown) m.set(it.dateIST.slice(0, 7), [...(m.get(it.dateIST.slice(0, 7)) ?? []), it]);
    return [...m.entries()];
  }, [shown]);
  const ingresses = items.filter((i): i is Extract<Item, { type: "ingress" }> => i.type === "ingress");
  const selected = ingresses.find((i) => i.id === picked) ?? ingresses[0];

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Transits"
        subtitle="Planets changing signs, and their conjunctions"
        onBack={back}
        art="/home/tools/panchang.webp"
        gradient="linear-gradient(135deg, #3A2A6E 0%, #17123A 100%)"
        shadow="rgba(23,18,58,0.30)"
      />

      <FilterChips chips={RANGES} active={range} onSelect={(id) => { setRange(id); setData(null); setShowAll(false); setPicked(null); }} />

      {err && <div className="gutter-m mt-3 rounded-2xl border border-[var(--tile-line)] p-3 text-center text-[11.5px] text-muted">{err}</div>}
      {!data && !err && <div className="mt-24 text-center text-muted">Reading the sky…</div>}

      {data && (
        <div className="lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-2">
          <div>
            <NowInSky data={data} />

            {/* free overview: the list, month by month */}
            <div className="gutter pt-5">
              <h3 className="section-title mb-2.5 lg:text-[16px]">Upcoming transits</h3>
              {months.length === 0 && <p className="text-[12.5px] text-muted">No sign changes in this range.</p>}
              {months.map(([ym, its]) => {
                const [y, m] = ym.split("-").map(Number);
                return (
                  <div key={ym} className="mb-4">
                    <div className="eyebrow mb-1.5 text-muted"><span>{MONTHS[m - 1]}</span> <span className="tnum">{y}</span></div>
                    <div className="overflow-hidden rounded-xl border border-[var(--line-strong)]">
                      {its.map((it, i) => (
                        <EventRow key={it.id} it={it} first={i === 0} active={picked != null && it.id === selected?.id} onPick={it.type === "ingress" ? () => setPicked(it.id) : undefined} />
                      ))}
                    </div>
                  </div>
                );
              })}
              {items.length > shown.length && (
                <button onClick={() => setShowAll(true)} className="mb-3 w-full rounded-xl border border-[var(--line-strong)] py-2.5 text-[13px] text-ink">
                  {`Show all ${items.length} events`}
                </button>
              )}
              <p className="mt-1 text-[10.5px] text-muted">Times in IST. Sidereal (Lahiri) positions, mean nodes.</p>
            </div>
          </div>

          {/* premium: the reading for one rashi, all twelve, retrogrades, remedies */}
          <div className="gutter pt-5">
            <PremiumGate product="transits_detailed" compact>
              <Detailed
                data={data}
                ingresses={ingresses}
                selected={selected}
                onPick={setPicked}
                rashi={rashi}
                setRashi={setRashi}
                fromProfile={profileRashi != null && profileRashi === rashi}
              />
            </PremiumGate>
          </div>
        </div>
      )}
    </div>
  );
}

function NowInSky({ data }: { data: TransitWindow }) {
  return (
    <div className="gutter pt-4">
      <h3 className="section-title mb-2.5 lg:text-[16px]">In the sky today</h3>
      <div className="grid grid-cols-4 gap-2">
        {ORDER.map((g) => {
          const retro = data.start.retrograde.includes(g);
          return (
            <div key={g} className="min-w-0 rounded-xl px-2 py-2.5 text-center" style={{ background: "var(--surface-2)" }}>
              <Planet id={g} size={22} className="mx-auto" />
              <div className="mt-1 truncate text-[11.5px] text-muted">{gName(g)}</div>
              <div className="truncate text-[12.5px] font-medium text-ink">{RASHI_NAMES[data.start.signs[g]]}</div>
              {retro && <div className="text-[10px] text-[var(--avoid)]">Retrograde</div>}
            </div>
          );
        })}
      </div>
      {data.start.yutis.map((y) => (
        <p key={y.sign} className="mt-2 flex items-start gap-1.5 text-[12px] text-ink">
          <Iconify icon="solar:link-circle-bold-duotone" width={16} height={16} className="mt-px shrink-0 text-[var(--bhagwa)]" />
          <span>{`Graha Yuti now: ${list(y.grahas)} together in ${RASHI_NAMES[y.sign]}`}</span>
        </p>
      ))}
    </div>
  );
}

function EventRow({ it, first, active, onPick }: { it: Item; first: boolean; active: boolean; onPick?: () => void }) {
  const lead: TransitGrahaId = it.type === "ingress" ? it.moves[0].graha : it.type === "station" ? it.graha : it.grahas[0];
  const body = (
    <div className={cx("flex gap-3 px-3.5 py-3 text-left", !first && "border-t border-[var(--line)]")} style={{ background: active ? "rgba(242,107,15,0.06)" : undefined }}>
      <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
        <Planet id={lead} size={24} />
        {it.type === "exact" && <Planet id={it.grahas[1]} size={18} />}
        {it.type === "ingress" && it.moves[1] && <Planet id={it.moves[1].graha} size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        {it.type === "ingress" && it.moves.map((m) => (
          <div key={m.graha} className="text-[13.5px] font-medium text-ink">{`${gName(m.graha)} enters ${RASHI_NAMES[m.toSign]}`}</div>
        ))}
        {it.type === "station" && (
          <div className="text-[13.5px] font-medium text-ink">
            {it.direction === "retrograde" ? `${gName(it.graha)} turns retrograde in ${RASHI_NAMES[it.sign]}` : `${gName(it.graha)} turns direct in ${RASHI_NAMES[it.sign]}`}
          </div>
        )}
        {it.type === "exact" && (
          <div className="text-[13.5px] font-medium text-ink">{`${gName(it.grahas[0])} and ${gName(it.grahas[1])} meet in ${RASHI_NAMES[it.sign]}`}</div>
        )}
        <div className="mt-0.5 tnum text-[11.5px] text-muted">{when(it.dateIST, it.timeIST)}</div>

        <p className="mt-1 text-[12px] leading-snug text-[var(--ink-dim)]">
          {it.type === "ingress" ? INGRESS_TEXT[it.moves[0].graha]
            : it.type === "station" ? (it.direction === "retrograde" ? RETRO_TEXT[it.graha] : DIRECT_TEXT[it.graha])
            : pairText(it.grahas[0], it.grahas[1])}
        </p>

        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {it.type === "station" && (it.direction === "retrograde" ? <Badge tone="avoid">Retrograde</Badge> : <Badge tone="good">Direct</Badge>)}
          {it.type === "exact" && <Badge tone="accent">Graha Yuti</Badge>}
          {it.type === "ingress" && it.moves.map((m) => (
            <span key={m.graha} className="contents">
              {m.retrograde && <Badge tone="avoid">{`${gName(m.graha)} retrograde`}</Badge>}
              {m.joins.length > 0 && <Badge tone="accent">{`Graha Yuti: ${gName(m.graha)} joins ${list(m.joins)}`}</Badge>}
              {m.leaves.length > 0 && <Badge tone="plain">{`${gName(m.graha)} leaves ${list(m.leaves)}`}</Badge>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
  return onPick ? <button className="block w-full" onClick={onPick}>{body}</button> : body;
}

function Detailed({
  data, ingresses, selected, onPick, rashi, setRashi, fromProfile,
}: {
  data: TransitWindow;
  ingresses: Extract<Item, { type: "ingress" }>[];
  selected?: Extract<Item, { type: "ingress" }>;
  onPick: (id: string) => void;
  rashi: number;
  setRashi: (r: number) => void;
  fromProfile: boolean;
}) {
  // retrograde periods inside the window, including one already under way
  const retros = useMemo(() => {
    const out: { graha: TransitGrahaId; from: string | null; to: string | null; sign: number }[] = [];
    const open = new Map<TransitGrahaId, { from: string | null; sign: number }>();
    for (const g of data.start.retrograde) open.set(g, { from: null, sign: data.start.signs[g] });
    for (const e of data.events) {
      if (e.kind !== "station") continue;
      if (e.direction === "retrograde") open.set(e.graha, { from: e.dateIST, sign: e.sign });
      else {
        const o = open.get(e.graha);
        out.push({ graha: e.graha, from: o?.from ?? null, to: e.dateIST, sign: o?.sign ?? e.sign });
        open.delete(e.graha);
      }
    }
    for (const [g, o] of open) out.push({ graha: g, from: o.from, to: null, sign: o.sign });
    return out.sort((a, b) => (a.from ?? "").localeCompare(b.from ?? ""));
  }, [data]);

  // remedies for the grahas now sitting in a house that asks for care
  const careful = ORDER.filter((g) => !gocharaSupportive(g, houseFromMoon(rashi, data.start.signs[g])));
  const remedyFor = careful.length ? careful : SLOW;
  const moves = ingresses.flatMap((it) => it.moves.filter((m) => m.toSign >= 0).map((m) => ({ it, m })));
  const [allMoves, setAllMoves] = useState(false);

  return (
    <div data-i18n-new>
      <h3 className="section-title lg:text-[16px]">For your rashi</h3>
      <p className="mt-0.5 text-[12px] text-muted">
        {fromProfile ? "Read from your Moon sign in your profile. Choose another to see theirs." : "Choose a Moon sign (rashi) to read the transits for it."}
      </p>
      <FilterChips
        className="!px-0"
        chips={RASHI_NAMES.map((n, i) => ({ id: String(i), label: n }))}
        active={String(rashi)}
        onSelect={(id) => setRashi(Number(id))}
      />

      {/* each sign change through this rashi's houses */}
      <p className="mt-3 text-[11.5px] leading-snug text-muted">{TONE_TEXT.supportive}</p>
      <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{TONE_TEXT.careful}</p>
      <div className="mt-2 overflow-hidden rounded-xl border border-[var(--line-strong)]">
        {moves.length === 0 && <p className="px-3.5 py-3 text-[12.5px] text-muted">No sign changes in this range.</p>}
        {(allMoves ? moves : moves.slice(0, 8)).map(({ it, m }, i) => {
          const h = houseFromMoon(rashi, m.toSign);
          const good = gocharaSupportive(m.graha, h);
          return (
            <div key={`${it.id}-${m.graha}`} className={cx("flex gap-3 px-3.5 py-3", i > 0 && "border-t border-[var(--line)]")}>
              <Planet id={m.graha} size={22} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-medium text-ink">{`${gName(m.graha)} through your house ${h}`}</span>
                  <span className="shrink-0 tnum text-[11px] text-muted">{shortDate(it.dateIST)}</span>
                </div>
                <p className="mt-0.5 text-[12px] leading-snug text-[var(--ink-dim)]">{HOUSE_TEXT[h - 1]}</p>
                <p className="mt-0.5 text-[11px]" style={{ color: good ? "var(--good)" : "var(--avoid)" }}>{good ? "Supportive" : "Go gently"}</p>
              </div>
            </div>
          );
        })}
        {!allMoves && moves.length > 8 && (
          <button onClick={() => setAllMoves(true)} className="block w-full border-t border-[var(--line)] py-2.5 text-[13px] text-ink">
            {`Show all ${moves.length}`}
          </button>
        )}
      </div>

      {/* one event across all twelve rashis */}
      {selected && (
        <div className="pt-5">
          <h3 className="section-title lg:text-[16px]">Across all 12 rashis</h3>
          <p className="mt-0.5 text-[12px] text-muted">Tap a sign change in the list, or choose one here.</p>
          <select
            value={selected.id}
            onChange={(e) => onPick(e.target.value)}
            className="mt-2 w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2 text-[13px] text-ink"
          >
            {ingresses.map((it) => (
              <option key={it.id} value={it.id}>
                {`${it.moves.map((m) => `${gName(m.graha)} enters ${RASHI_NAMES[m.toSign]}`).join(", ")}, ${shortDate(it.dateIST)}`}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[12px] leading-snug text-[var(--ink-dim)]">{SIGN_TEXT[selected.moves[0].toSign]}</p>
          <div className="mt-2 overflow-hidden rounded-xl border border-[var(--line-strong)]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="text-[11.5px] font-semibold text-ink" style={{ background: "var(--surface-2)" }}>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Rashi</th>
                  <th className="whitespace-nowrap px-2 py-2.5">House</th>
                  <th className="px-3.5 py-2.5">What it touches</th>
                </tr>
              </thead>
              <tbody>
                {RASHI_NAMES.map((n, r) => {
                  const m = selected.moves[0];
                  const h = houseFromMoon(r, m.toSign);
                  const good = gocharaSupportive(m.graha, h);
                  return (
                    <tr key={n} className="border-t border-[var(--line)] align-top" style={{ background: r === rashi ? "rgba(242,107,15,0.08)" : undefined }}>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <div className="text-ink">{n}</div>
                        <div className="text-[10.5px] text-muted">{RASHI_EN[r]}</div>
                      </td>
                      <td className="px-2 py-2.5 tnum text-ink">{h}</td>
                      <td className="px-3.5 py-2.5">
                        <div className="text-[12px] leading-snug text-[var(--ink-dim)]">{HOUSE_TEXT[h - 1]}</div>
                        <div className="mt-0.5 text-[11px]" style={{ color: good ? "var(--good)" : "var(--avoid)" }}>{good ? "Supportive" : "Go gently"}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* retrograde analysis */}
      <div className="pt-5">
        <h3 className="section-title lg:text-[16px]">Retrograde analysis</h3>
        {retros.length === 0 && <p className="mt-1 text-[12.5px] text-muted">No planet turns retrograde in this range.</p>}
        <div className={cx(retros.length > 0 && "mt-2 overflow-hidden rounded-xl border border-[var(--line-strong)]")}>
          {retros.map((r, i) => {
            const h = houseFromMoon(rashi, r.sign);
            return (
              <div key={`${r.graha}-${r.from}`} className={cx("flex gap-3 px-3.5 py-3", i > 0 && "border-t border-[var(--line)]")}>
                <Planet id={r.graha} size={22} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink">{`${gName(r.graha)} retrograde in ${RASHI_NAMES[r.sign]}`}</div>
                  <div className="mt-0.5 tnum text-[11.5px] text-muted">
                    {r.from && r.to ? `${shortDate(r.from)} to ${shortDate(r.to)}`
                      : r.to ? `Already retrograde, direct on ${shortDate(r.to)}`
                      : r.from ? `From ${shortDate(r.from)}, beyond this range` : "Retrograde through this whole range"}
                  </div>
                  <p className="mt-1 text-[12px] leading-snug text-[var(--ink-dim)]">{RETRO_TEXT[r.graha]}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">{`For you it works through house ${h}: ${HOUSE_TEXT[h - 1]}`}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* remedies */}
      <div className="pt-5">
        <h3 className="section-title lg:text-[16px]">Remedies</h3>
        <p className="mt-0.5 text-[12px] text-muted">
          {careful.length ? "For the grahas now moving through houses that ask for care." : "Your current transits are mostly supportive. These are for the slow movers."}
        </p>
        <div className="mt-2 overflow-hidden rounded-xl border border-[var(--line-strong)]">
          {remedyFor.map((g, i) => (
            <div key={g} className={cx("flex gap-3 px-3.5 py-3", i > 0 && "border-t border-[var(--line)]")}>
              <Planet id={g} size={22} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[13px] font-medium text-ink">{gName(g)}</span>
                  <span className="text-[12px] text-[var(--bhagwa)]" translate="no">{REMEDY[g].mantra}</span>
                </div>
                <p className="mt-0.5 text-[12px] leading-snug text-[var(--ink-dim)]">{REMEDY[g].practice}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] text-muted">{REMEDY_NOTE}</p>
      </div>
    </div>
  );
}
