"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, CaretLeft, CaretRight, MagnifyingGlass, MapPin, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { openDirections, type MapsPlace } from "@/lib/maps";
import {
  JYOTIRLINGAS, SHAKTI_PEETHAS,
  jyotirlingaMaps, peethaMaps, searchJyotirlingas, searchPeethas, groupPeethas,
  type Jyotirlinga, type ShaktiPeetha,
} from "@/lib/sacred-sites";
import s from "./sacred-sites.module.css";

/**
 * Sacred Sites: the 12 Jyotirlingas and the 51 Shakti Peethas, searchable,
 * the Peethas grouped by state or country, each with Google Maps directions,
 * and a page of its own for every temple. Sources are cited in lib/sacred-sites.ts.
 */
type Tab = "jyotirlingas" | "peethas";

const ART = {
  jyotirlingas: { deity: "/spot/deity-shiva.webp", leaf: "/mandir/flowers/belpatra.webp" }, // bel leaves, offered to Shiva
  peethas: { deity: "/spot/deity-durga.webp", leaf: "/mandir/flowers/hibiscus.webp" },      // red hibiscus, offered to the Devi
} as const;

// display wording only: no abbreviations, English for the one Sanskrit gloss
const say = (t: string | undefined) =>
  (t || "").replace(/(\d+) km\b/g, "$1 kilometres").replace(/svayambhu \(self-born\)/g, "self-born");

const lingaAt = (j: Jyotirlinga) =>
  [j.town, j.district === j.town ? "" : `${j.district} district`, j.state].filter(Boolean).join(", ");

export function SacredSitesScreen() {
  const { back, screen, haptic } = useApp();
  const [tab, setTab] = useState<Tab>(screen.params?.tab === "peethas" ? "peethas" : "jyotirlingas");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listScroll = useRef(0);

  const lingas = useMemo(() => searchJyotirlingas(JYOTIRLINGAS, q), [q]);
  const peethas = useMemo(() => searchPeethas(SHAKTI_PEETHAS, q), [q]);
  const groups = useMemo(() => groupPeethas(peethas), [peethas]);
  // what is on screen, in order, for "Next"
  const order: (Jyotirlinga | ShaktiPeetha)[] = tab === "jyotirlingas" ? lingas : groups.flatMap((g) => g.items);
  const isL = tab === "jyotirlingas";

  // a temple opens at its top; the list comes back where it was left
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (el) el.scrollTop = openId ? 0 : listScroll.current;
  }, [openId]);

  const open = (id: string) => {
    if (!openId && rootRef.current) listScroll.current = rootRef.current.scrollTop;
    setOpenId(id);
  };
  const pickTab = (t: Tab) => {
    if (t === tab) return;
    haptic(6);
    setTab(t);
  };
  const clear = () => {
    setQ("");
    inputRef.current?.focus();
  };

  const cls = `${s.root} ${isL ? "" : s.devi} no-scrollbar`;
  const idx = openId ? order.findIndex((x) => x.id === openId) : -1;

  if (openId && idx >= 0) {
    const t = order[idx];
    const next = order[idx + 1];
    return (
      <div ref={rootRef} className={cls} data-i18n-new>
        <div key={t.id} className={s.one}>
          {isL ? <LingaHero j={t as Jyotirlinga} onBack={() => { haptic(6); setOpenId(null); }} />
               : <PeethaHero p={t as ShaktiPeetha} onBack={() => { haptic(6); setOpenId(null); }} />}
          <div className={s.body}>
            <SiteStory kind={isL ? "jyotirlingas" : "peethas"} id={t.id} note={t.note}>
              {isL ? <LingaFacts j={t as Jyotirlinga} /> : <PeethaFacts p={t as ShaktiPeetha} full />}
            </SiteStory>
            {next ? (
              <button className={s.next} onClick={() => { haptic(8); setOpenId(next.id); }}>
                <img src={ART[tab].leaf} alt="" />
                <span><small>Next</small><b>{say(next.name)}</b></span>
                <ArrowRight size={18} weight="bold" />
              </button>
            ) : null}
            <div className={s.pad} />
          </div>
        </div>
      </div>
    );
  }

  const none = (
    <div className={s.none}>
      <p>Nothing matches that search.</p>
      <button className={s.clear} onClick={clear}>Clear search</button>
    </div>
  );

  return (
    <div ref={rootRef} className={cls} data-i18n-new>
      <div className={s.top}>
        <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
      </div>
      <div className={s.titlebar}>
        <h1>Jyotirlingas and Shakti Peethas</h1>
        <span className={s.deity} aria-hidden="true">
          <img className={s.shiva} src={ART.jyotirlingas.deity} alt="" />
          <img className={s.devi} src={ART.peethas.deity} alt="" />
        </span>
      </div>

      <div className={s.seg} role="tablist">
        <span className={s.thumb} />
        <button role="tab" aria-selected={isL} onClick={() => pickTab("jyotirlingas")}>Jyotirlingas</button>
        <button role="tab" aria-selected={!isL} onClick={() => pickTab("peethas")}>Shakti Peethas</button>
      </div>

      <label className={s.search}>
        <MagnifyingGlass size={18} weight="bold" />
        <input
          ref={inputRef}
          // text, not search: the native clear cross would double ours
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={isL ? "Search by name, place, state or form" : "Search by name, place, country or goddess"}
          aria-label="Search sacred sites"
        />
        {q ? (
          <button onClick={(e) => { e.preventDefault(); clear(); }} aria-label="Clear search"><X size={15} weight="bold" /></button>
        ) : null}
      </label>

      {isL ? (
        lingas.length ? (
          <div className={`${s.cards} ${s.first}`}>
            {lingas.map((j, i) => <LingaCard key={j.id} j={j} i={i} onOpen={open} />)}
          </div>
        ) : none
      ) : groups.length ? (
        <div>
          {groups.map((g) => (
            <section key={g.region}>
              <h3 className={s.region}>{g.region}</h3>
              <div className={s.cards}>
                {g.items.map((p, i) => <PeethaCard key={p.id} p={p} i={i} onOpen={open} />)}
              </div>
            </section>
          ))}
        </div>
      ) : none}

      <div className={s.pad} />
    </div>
  );
}

/* ═══ pieces ═══ */

function Directions({ place }: { place: MapsPlace }) {
  const { haptic } = useApp();
  return (
    <button
      className={s.dir}
      onClick={(e) => { e.stopPropagation(); haptic(6); openDirections(place); }}
    >
      <MapPin size={17} weight="fill" />
      Get directions
    </button>
  );
}

const Caret = () => <span className={s.open}><CaretRight size={18} weight="bold" /></span>;

/** Directions for a Peetha: the pill, a word when it only reaches the area, or why there are none. */
function PeethaGo({ p, more }: { p: ShaktiPeetha; more?: boolean }) {
  const maps = peethaMaps(p);
  return maps ? (
    <div className={s.go}>
      <Directions place={maps} />
      {more ? <Caret /> : null}
      {p.approx ? <span className={s.why}>Leads to the area, not to the shrine itself.</span> : null}
    </div>
  ) : (
    <div className={s.go}>
      <span className={s.why}>No directions, as the place is not settled.</span>
      {more ? <Caret /> : null}
    </div>
  );
}

function PeethaFacts({ p, full }: { p: ShaktiPeetha; full?: boolean }) {
  return (
    <dl className={s.facts}>
      <dt>Goddess</dt><dd translate="no">{say(p.devi) || "Not given"}</dd>
      <dt>Bhairava</dt><dd translate="no">{say(p.bhairava) || "Not given"}</dd>
      <dt>Body part</dt><dd>{say(p.bodyPart) || "Not given"}</dd>
      {full ? (
        <>
          <dt>{p.country === "India" ? "State" : "Country"}</dt>
          <dd>{say(p.uncertain ? p.country : p.region)}</dd>
        </>
      ) : null}
    </dl>
  );
}

function LingaFacts({ j }: { j: Jyotirlinga }) {
  return (
    <dl className={s.facts}>
      <dt>Form of Shiva</dt><dd translate="no">{say(j.deity)}</dd>
      <dt>Town</dt><dd>{say(j.town)}</dd>
      <dt>District</dt><dd>{say(j.district)}</dd>
      <dt>State</dt><dd>{say(j.state)}</dd>
    </dl>
  );
}

function useCardProps(id: string, i: number, onOpen: (id: string) => void) {
  const { haptic } = useApp();
  const go = () => { haptic(8); onOpen(id); };
  return {
    role: "button" as const,
    tabIndex: 0,
    style: { "--d": `${Math.min(i, 8) * 35}ms` } as CSSProperties,
    onClick: go,
    onKeyDown: (e: KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(); } },
  };
}

function LingaCard({ j, i, onOpen }: { j: Jyotirlinga; i: number; onOpen: (id: string) => void }) {
  return (
    <article className={s.card} {...useCardProps(j.id, i, onOpen)}>
      <img src={ART.jyotirlingas.leaf} alt="" />
      <h2>{say(j.name)}</h2>
      <p className={s.form}>Shiva as <span translate="no">{say(j.deity)}</span></p>
      <p className={s.at}><MapPin size={15} weight="bold" /><span>{say(lingaAt(j))}</span></p>
      <p className={s.note}>{say(j.note)}</p>
      <div className={s.go}><Directions place={jyotirlingaMaps(j)} /><Caret /></div>
    </article>
  );
}

function PeethaCard({ p, i, onOpen }: { p: ShaktiPeetha; i: number; onOpen: (id: string) => void }) {
  return (
    <article className={s.card} {...useCardProps(p.id, i, onOpen)}>
      <img src={ART.peethas.leaf} alt="" />
      <h2>{say(p.name)}</h2>
      <p className={s.at}><MapPin size={15} weight="bold" /><span>{say(p.place)}</span></p>
      <PeethaFacts p={p} />
      {p.note ? <p className={s.note}>{say(p.note)}</p> : null}
      <PeethaGo p={p} more />
    </article>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button className={`${s.ic} ${s.back}`} onClick={onBack} aria-label="Back">
      <CaretLeft size={20} weight="bold" />
    </button>
  );
}

function LingaHero({ j, onBack }: { j: Jyotirlinga; onBack: () => void }) {
  return (
    <div className={s.hero}>
      <BackButton onBack={onBack} />
      <img src={ART.jyotirlingas.deity} alt="" />
      <h1>{say(j.name)}</h1>
      <p className={s.form}>Shiva as <span translate="no">{say(j.deity)}</span></p>
      <p className={s.at}><MapPin size={15} weight="bold" /><span>{say(lingaAt(j))}</span></p>
      <div className={s.go}><Directions place={jyotirlingaMaps(j)} /></div>
    </div>
  );
}

function PeethaHero({ p, onBack }: { p: ShaktiPeetha; onBack: () => void }) {
  return (
    <div className={s.hero}>
      <BackButton onBack={onBack} />
      <img src={ART.peethas.deity} alt="" />
      <h1>{say(p.name)}</h1>
      <p className={s.at}><MapPin size={15} weight="bold" /><span>{say(p.place)}</span></p>
      <PeethaGo p={p} />
    </div>
  );
}

/* Full stories and extra facts, written by the Divasya team. Loaded per list
   (public/sacred-stories), so the long text never weighs on the list itself. */
type StoryEntry = { story: string[]; facts?: { label: string; value: string }[] };
const STORY_CACHE: Partial<Record<string, Record<string, StoryEntry>>> = {};
const SHOWN = new Set(["Deity", "Goddess", "Bhairava", "Part of Sati", "Where"]);

function SiteStory({ kind, id, note, children }: { kind: "jyotirlingas" | "peethas"; id: string; note?: string; children: ReactNode }) {
  const [all, setAll] = useState<Record<string, StoryEntry> | undefined>(STORY_CACHE[kind]);
  useEffect(() => {
    if (STORY_CACHE[kind]) { setAll(STORY_CACHE[kind]); return; }
    let on = true;
    fetch(`/sacred-stories/${kind}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) { STORY_CACHE[kind] = d; if (on) setAll(d); } })
      .catch(() => {});
    return () => { on = false; };
  }, [kind]);
  const e = all?.[id];
  const extra = (e?.facts ?? []).filter((f) => !SHOWN.has(f.label));
  return (
    <>
      {e?.story?.length ? (
        <div className={s.story}>{e.story.map((para, i) => <p key={i}>{para}</p>)}</div>
      ) : note ? <p>{say(note)}</p> : null}
      <h3 className={s.h}>{kind === "jyotirlingas" ? "The temple" : "The Peetha"}</h3>
      {children}
      {extra.length ? (
        <dl className={s.facts} style={{ marginTop: 0 }}>
          {extra.map((f) => (
            <span key={f.label} style={{ display: "contents" }}><dt>{f.label}</dt><dd>{f.value}</dd></span>
          ))}
        </dl>
      ) : null}
    </>
  );
}
