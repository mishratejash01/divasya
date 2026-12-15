"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { FilterChips } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { openDirections, type MapsPlace } from "@/lib/maps";
import {
  JYOTIRLINGAS, SHAKTI_PEETHAS, UNCERTAIN_REGION,
  jyotirlingaMaps, peethaMaps, searchJyotirlingas, searchPeethas, groupPeethas,
  type Jyotirlinga, type ShaktiPeetha,
} from "@/lib/sacred-sites";

/**
 * Sacred Sites: the 12 Jyotirlingas and the 51 Shakti Peethas, searchable,
 * the Peethas grouped by state or country, each with Google Maps directions.
 * Sources for both lists are cited in lib/sacred-sites.ts.
 */
type Tab = "jyotirlingas" | "peethas";
const OUT = [0.16, 1, 0.3, 1] as const;

export function SacredSitesScreen() {
  const { back, screen } = useApp();
  const [tab, setTab] = useState<Tab>(screen.params?.tab === "peethas" ? "peethas" : "jyotirlingas");
  const [q, setQ] = useState("");

  const lingas = useMemo(() => searchJyotirlingas(JYOTIRLINGAS, q), [q]);
  const peethas = useMemo(() => searchPeethas(SHAKTI_PEETHAS, q), [q]);
  const groups = useMemo(() => groupPeethas(peethas), [peethas]);
  const shown = tab === "jyotirlingas" ? lingas.length : peethas.length;
  const filtering = q.trim().length > 0;

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Sacred Sites"
        subtitle="12 Jyotirlingas and 51 Shakti Peethas"
        onBack={back}
        art="/illustrations/trishul.png"
        gradient="linear-gradient(135deg, #6B1E2C 0%, #2E0B14 100%)"
        shadow="rgba(46,11,20,0.30)"
      />

      <FilterChips
        chips={[{ id: "jyotirlingas", label: "12 Jyotirlingas" }, { id: "peethas", label: "51 Shakti Peethas" }]}
        active={tab}
        onSelect={(id) => setTab(id as Tab)}
      />

      <div className="gutter-m mt-3 flex items-center gap-2 rounded-2xl px-3 py-2.5 surface">
        <MagnifyingGlass size={15} className="shrink-0 text-muted" />
        <input
          // text, not search: the native clear cross would double ours
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tab === "jyotirlingas" ? "Search by name, place, state or deity" : "Search by name, place, state, country or Devi"}
          aria-label="Search sacred sites"
          className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-muted"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Clear search" className="shrink-0 text-muted"><X size={13} /></button>
        )}
      </div>
      {filtering && shown > 0 && (
        <p className="gutter mt-2 text-[11px] text-muted tnum">{shown === 1 ? "1 site found" : `${shown} sites found`}</p>
      )}

      {shown === 0 ? (
        <div className="gutter pt-10 text-center">
          <p className="text-[12.5px] text-ink">Nothing matches that search.</p>
          <button onClick={() => setQ("")} className="mt-3 rounded-full px-4 py-2 text-[11.5px] btn-saffron">Clear search</button>
        </div>
      ) : tab === "jyotirlingas" ? (
        <div className="gutter grid gap-2.5 pt-3 pb-6">
          {lingas.map((j, i) => <LingaCard key={j.id} j={j} i={i} />)}
        </div>
      ) : (
        <div className="pb-6">
          {!filtering && (
            <p className="gutter measure pt-3 text-[11.5px] leading-relaxed text-muted">
              The 51 seats of the Goddess as listed in the Tantra Chudamani, grouped by state and country.
            </p>
          )}
          {groups.map((g) => (
            <section key={g.region} className="gutter pt-5">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="section-title">{g.region}</h3>
                <span className="eyebrow text-muted tnum">{g.items.length === 1 ? "1 peetha" : `${g.items.length} peethas`}</span>
              </div>
              {g.region === UNCERTAIN_REGION && (
                <p className="mb-2 text-[11px] leading-snug text-muted">The source does not settle where these lie, so no directions are given.</p>
              )}
              <div className="grid gap-2.5">
                {g.items.map((s, i) => <PeethaCard key={s.id} s={s} i={i} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

const cardStyle = { border: "1px solid var(--line-card)" };

function Num({ n }: { n: number }) {
  return <span className="font-display text-[12px] tnum" style={{ color: "var(--bhagwa-deep)" }}>{String(n).padStart(2, "0")}</span>;
}

function LingaCard({ j, i }: { j: Jyotirlinga; i: number }) {
  return (
    <motion.article
      className="flex flex-col rounded-2xl p-3.5"
      style={cardStyle}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(i, 8) * 0.035, ease: OUT }}
    >
      <div className="flex items-baseline gap-2">
        <Num n={j.n} />
        <h4 className="min-w-0 flex-1 font-display text-[15px] leading-snug text-ink">{j.name}</h4>
      </div>
      <p className="mt-0.5 text-[12px] text-ink-dim">
        Shiva as <span translate="no">{j.deity}</span>
      </p>
      <p className="mt-0.5 text-[11.5px] text-muted">{[j.town, j.district === j.town ? "" : `${j.district} district`, j.state].filter(Boolean).join(", ")}</p>
      <p className="mt-2 text-[12px] italic leading-snug text-ink-dim">{j.note}</p>
      <DirectionsRow place={jyotirlingaMaps(j)} />
    </motion.article>
  );
}

function PeethaCard({ s, i }: { s: ShaktiPeetha; i: number }) {
  const maps = peethaMaps(s);
  return (
    <motion.article
      className="flex flex-col rounded-2xl p-3.5"
      style={cardStyle}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(i, 8) * 0.035, ease: OUT }}
    >
      <div className="flex items-baseline gap-2">
        <Num n={s.n} />
        <h4 className="min-w-0 flex-1 font-display text-[15px] leading-snug text-ink">{s.name}</h4>
      </div>
      <p className="mt-0.5 text-[11.5px] text-muted">{s.place}</p>

      {/* label and value on one row each: three narrow columns broke names like Rakshaseshwar mid-word */}
      <dl className="mt-2.5 overflow-hidden rounded-xl px-3" style={{ background: "var(--surface-2)" }}>
        {([["Body part", s.bodyPart, false], ["Devi", s.devi, true], ["Bhairava", s.bhairava, true]] as const).map(([label, value, name], k) => (
          <div key={label} className="flex items-baseline gap-3 py-1.5" style={{ borderTop: k ? "1px solid var(--line)" : "none" }}>
            <dt className="w-[72px] shrink-0 eyebrow text-muted">{label}</dt>
            <dd className="min-w-0 flex-1 text-[12.5px] leading-snug text-ink" translate={name ? "no" : undefined}>{value || "Not given"}</dd>
          </div>
        ))}
      </dl>

      {s.note && <p className="mt-2 text-[12px] italic leading-snug text-ink-dim">{s.note}</p>}
      {maps ? <DirectionsRow place={maps} approx={s.approx} /> : null}
    </motion.article>
  );
}

function DirectionsRow({ place, approx }: { place: MapsPlace; approx?: boolean }) {
  const { haptic } = useApp();
  return (
    <div className="mt-auto flex items-center gap-2.5 pt-3">
      <button
        onClick={() => { haptic(6); openDirections(place); }}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium btn-saffron"
      >
        <Iconify icon="solar:map-arrow-right-bold-duotone" width={16} />
        Get directions
      </button>
      {approx && <span className="text-[10.5px] leading-snug text-muted">Leads to the area; the shrine is not pinpointed.</span>}
    </div>
  );
}
