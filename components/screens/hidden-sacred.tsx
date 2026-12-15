"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CaretDown, CaretLeft, ImageSquare, MagnifyingGlass, MapPin, NavigationArrow, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import {
  SACRED_STATES, loadSacredIndex, loadSacredState, sacredWash,
  type SacredState, type SacredStateRef, type SacredTempleRef,
} from "@/lib/hidden-sacred";
import { directionsUrl } from "@/lib/maps";
import { hiddenTempleMaps, matchesQuery } from "@/lib/sacred-sites";
import { ImageLightbox } from "../image-lightbox";
import s from "./hidden-sacred.module.css";

/**
 * Sacred Sites: lesser-known temples, state by state.
 *
 * One screen, three depths, chosen by params:
 *   (none)               every state as its map on a pastel of its own hue, with
 *                        search and word filters across every temple
 *   { state }            that state's introduction and its temples as cards
 *   { state, temple }    one temple's story, read like a short essay
 * The index and the essays come from the backend (/api/sacred); the copies
 * bundled with the app stand in when it can't be reached.
 */
const OUT = [0.16, 1, 0.3, 1] as const;
const H = "/hidden-sacred";

type Lang = "en" | "hi";
const T = {
  title: { en: "Sacred Sites", hi: "पवित्र स्थल" },
  search: { en: "Search a temple, town, deity or state", hi: "मंदिर, नगर, देवता या राज्य खोजें" },
  clear: { en: "Clear", hi: "मिटाएँ" },
  none: { en: "Nothing matches. Try another name or place.", hi: "कुछ नहीं मिला। कोई और नाम या स्थान आज़माएँ।" },
  story: { en: "Read the story", hi: "कहानी पढ़ें" },
  discover: { en: "Temples to discover", hi: "खोजने योग्य मंदिर" },
  share: { en: "What these places share", hi: "इन स्थानों में क्या साझा है" },
  more: { en: "Read more", hi: "और पढ़ें" },
  less: { en: "Show less", hi: "कम दिखाएँ" },
  directions: { en: "Get directions", hi: "रास्ता देखें" },
  photos: { en: "Photos", hi: "तस्वीरें" },
  next: { en: "Next temple", hi: "अगला मंदिर" },
  back: { en: "Back", hi: "वापस" },
  failed: { en: "The story couldn't load just now. Please try again.", hi: "कहानी अभी लोड नहीं हो सकी। कृपया फिर से कोशिश करें।" },
} satisfies Record<string, Record<Lang, string>>;

const FILTERS: [string, Record<Lang, string>][] = [
  ["all", { en: "All", hi: "सभी" }],
  ["shiva", { en: "Shiva", hi: "शिव" }],
  ["devi", { en: "Devi", hi: "देवी" }],
  ["vishnu", { en: "Vishnu and Krishna", hi: "विष्णु और कृष्ण" }],
  ["hanuman", { en: "Hanuman", hi: "हनुमान" }],
  ["shakti-peeth", { en: "Shakti Peeth", hi: "शक्ति पीठ" }],
  ["sun", { en: "Surya", hi: "सूर्य" }],
  ["jain", { en: "Jain", hi: "जैन" }],
  ["sikh", { en: "Sikh", hi: "सिख" }],
  ["other", { en: "Other sacred places", hi: "अन्य पवित्र स्थल" }],
];

const wash = (st: SacredStateRef) => ({ "--wash": sacredWash(st.tint[0]) }) as CSSProperties;

/** The index: bundled at first paint, replaced by the backend's (with tags) when it arrives. */
function useSacredIndex() {
  const [states, setStates] = useState<SacredStateRef[]>(SACRED_STATES);
  useEffect(() => {
    let on = true;
    loadSacredIndex().then((d) => { if (on) setStates(d); });
    return () => { on = false; };
  }, []);
  return states;
}

function useSacredState(id: string) {
  const [data, setData] = useState<SacredState | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    setFailed(false);
    loadSacredState(id).then((d) => on && setData(d)).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [id]);
  return { data, failed };
}

export function HiddenSacredScreen() {
  const { screen } = useApp();
  const states = useSacredIndex();
  const stateId = screen.params?.state as string | undefined;
  const templeId = screen.params?.temple as string | undefined;
  const ref = states.find((x) => x.id === stateId);
  if (ref && templeId) return <TempleStory key={templeId} stateRef={ref} templeId={templeId} />;
  if (ref) return <StateTemples stateRef={ref} />;
  return <AllStates states={states} />;
}

/** A long temple name steps down in size until its longest word fits. */
function FitName({ text }: { text: string }) {
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const b = el.current;
    if (!b) return;
    let f = 18;
    b.style.fontSize = `${f}px`;
    while (b.scrollWidth > b.clientWidth + 1 && f > 14) { f -= 0.5; b.style.fontSize = `${f}px`; }
  }, [text]);
  return <b ref={el}>{text}</b>;
}

function TempleCard({ t, i, place, style, onOpen, lang, maps }: {
  t: SacredTempleRef; i: number; place: string; style?: CSSProperties; onOpen: () => void; lang: Lang;
  /** a directions link, shown beside "Read the story" (search results) */
  maps?: string;
}) {
  const { haptic } = useApp();
  // a div, not a button: the directions link sits inside it
  return (
    <div
      role="button"
      tabIndex={0}
      className={cx(s.tcard, i % 2 ? s.l : s.r)}
      style={style}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${H}/t/${t.id}.webp`} alt="" loading="lazy" decoding="async" />
      <span className={s.tt}>
        <FitName text={t.name} />
        {place && <em><MapPin size={14} weight="bold" />{place}</em>}
      </span>
      <p>{t.essence}</p>
      <span className={s.cardActs}>
        <span className={s.go}>{T.story[lang]}<ArrowRight size={15} weight="bold" /></span>
        {maps && (
          <a className={s.go} href={maps} target="_blank" rel="noopener noreferrer"
            onClick={(e) => { e.stopPropagation(); haptic(6); }}>
            <NavigationArrow size={15} weight="bold" />{T.directions[lang]}
          </a>
        )}
      </span>
    </div>
  );
}

/* ---------- every state, with search and filters ---------- */

function AllStates({ states }: { states: SacredStateRef[] }) {
  const { back, go, lang, haptic } = useApp();
  const [q, setQ] = useState("");
  const [f, setF] = useState("all");
  // filters only when the index carries tags (the backend's does; the bundled copy does not)
  const hasTags = states.some((st) => st.temples.some((t) => t.tags && t.tags.length));
  const all = useMemo(
    () => states.flatMap((st) => st.temples.map((t) => ({ t, st }))),
    [states],
  );
  const query = q.trim();
  const filter = hasTags ? f : "all";
  // every word of the search, found in the name, town, state or essence (the
  // essence names the deity, which the index has no field for)
  const hits = !query && filter === "all"
    ? null
    : all.filter(({ t, st }) =>
        (filter === "all" || (t.tags ?? []).includes(filter)) &&
        (!query || matchesQuery([t.name, t.place, st.name, t.essence], query)));

  return (
    <div className={s.page}>
      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        <div className={s.head}>
          <button className={s.ic} onClick={back} aria-label={T.back[lang]}><CaretLeft size={20} weight="bold" /></button>
          <b>{T.title[lang]}</b>
          <span className={s.ic} />
        </div>
        <label className={s.search}>
          <MagnifyingGlass size={18} weight="bold" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search[lang]} enterKeyHint="search" />
          {q && <button onClick={() => setQ("")} aria-label={T.clear[lang]}><X size={15} weight="bold" /></button>}
        </label>
        {hasTags && (
          <div className={s.filters}>
            {FILTERS.map(([k, n]) => (
              <button key={k} className={cx(k === f && s.on)} onClick={() => { setF(k); haptic(6); }}>{n[lang]}</button>
            ))}
          </div>
        )}

        {hits === null ? (
          <div className={s.grid}>
            {states.map((st) => (
              <button key={st.id} className={s.state} style={wash(st)} onClick={() => { haptic(8); go("sacred", { state: st.id }); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${H}/map-${st.id}.webp`} alt="" loading="lazy" decoding="async" />
                <b>{st.name}</b>
              </button>
            ))}
          </div>
        ) : hits.length ? (
          <div className={cx(s.tcards, s.found)}>
            {hits.map(({ t, st }, i) => (
              <TempleCard key={t.id} t={t} i={i} lang={lang} style={wash(st)}
                place={`${t.place ? `${t.place}, ` : ""}${st.name}`}
                maps={directionsUrl(hiddenTempleMaps(st, t))}
                onOpen={() => { haptic(8); go("sacred", { state: st.id, temple: t.id }); }} />
            ))}
          </div>
        ) : (
          <p className={s.none}>{T.none[lang]}</p>
        )}
      </div>
    </div>
  );
}

/** The state's map card, used by the home screen's Sacred Sites rail. */
export function StateCard({ s: st, i, onOpen, wide }: { s: SacredStateRef; i: number; onOpen: () => void; wide?: boolean }) {
  return (
    <motion.button
      onClick={onOpen}
      className={`flex flex-col items-center text-center ${wide ? "w-[142px] shrink-0" : ""}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(i, 8) * 0.04, ease: OUT }}
      whileTap={{ scale: 0.96 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" decoding="async"
        src={`${H}/map-${st.id}.webp`}
        alt=""
        className="sacred-float aspect-square w-full object-contain"
        style={{ animationDelay: `${(i % 4) * 0.6}s`, filter: "drop-shadow(0 8px 14px rgba(60,20,10,0.18))" }}
      />
      <span className="mt-1 font-display text-[15px] leading-tight text-ink">{st.name}</span>
    </motion.button>
  );
}

/* ---------- one state ---------- */

function StateTemples({ stateRef }: { stateRef: SacredStateRef }) {
  const { back, go, lang, haptic } = useApp();
  const { data } = useSacredState(stateRef.id);
  const [more, setMore] = useState(false);
  const intro = data?.intro ?? [];
  const thread = data?.thread ?? [];
  return (
    <div className={s.page} style={wash(stateRef)}>
      <div className={cx(s.scroll, "no-scrollbar screen-bottom")}>
        <div className={s.hero}>
          <button className={s.back} onClick={back} aria-label={T.back[lang]}><CaretLeft size={20} weight="bold" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${H}/map-${stateRef.id}.webp`} alt="" />
          <h1>{stateRef.name}</h1>
          {stateRef.tagline && <p className={s.tag}>{stateRef.tagline}</p>}
        </div>

        {intro.length > 0 && (
          <div className={s.intro}>
            {(more ? intro : intro.slice(0, 1)).map((p, i) => <p key={i}>{p}</p>)}
            {intro.length > 1 && (
              <button className={cx(s.read, more && s.open)} onClick={() => { setMore((m) => !m); haptic(5); }}>
                {more ? T.less[lang] : T.more[lang]}<CaretDown size={14} weight="bold" />
              </button>
            )}
          </div>
        )}

        <h3 className={s.h}>{T.discover[lang]}</h3>
        <div className={s.tcards}>
          {stateRef.temples.map((t, i) => (
            <TempleCard key={t.id} t={t} i={i} lang={lang} place={t.place}
              onOpen={() => { haptic(8); go("sacred", { state: stateRef.id, temple: t.id }); }} />
          ))}
        </div>

        {thread.length > 0 && (
          <div className={s.thread}>
            <h3>{T.share[lang]}</h3>
            {thread.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- one temple ---------- */

function TempleStory({ stateRef, templeId }: { stateRef: SacredStateRef; templeId: string }) {
  const { back, go, lang, haptic } = useApp();
  const { data, failed } = useSacredState(stateRef.id);
  const idx = stateRef.temples.findIndex((t) => t.id === templeId);
  const ref = stateRef.temples[idx];
  const temple = data?.temples.find((t) => t.id === templeId);
  const next = stateRef.temples[idx + 1];
  // a photo, enlarged
  const [zoom, setZoom] = useState<number | null>(null);
  if (!ref) return null;
  const name = temple?.name || ref.name;
  const place = temple?.place ?? ref.place;
  const essence = temple?.essence || ref.essence;
  const where = `${place ? `${place}, ` : ""}${stateRef.name}`;
  const maps = directionsUrl(hiddenTempleMaps(stateRef, { ...ref, name, place }));
  const images = temple?.images ?? [];

  return (
    <div className={s.page} style={wash(stateRef)}>
      <div className={cx(s.scroll, "no-scrollbar", !next && "screen-bottom")}>
        <div className={cx(s.hero, s.heroT)}>
          <button className={s.back} onClick={back} aria-label={T.back[lang]}><CaretLeft size={20} weight="bold" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${H}/t/${ref.id}.webp`} alt="" />
          <h1>{name}</h1>
          <p className={s.place}><MapPin size={15} weight="bold" />{where}</p>
          <a className={s.dir} href={maps} target="_blank" rel="noopener noreferrer" onClick={() => haptic(6)}>
            <NavigationArrow size={16} weight="bold" />{T.directions[lang]}
          </a>
          {essence && <p className={s.tag}>{essence}</p>}
        </div>

        <div className={s.essay}>
          {temple ? (
            temple.body.map((b, i) => (
              <div key={i}>
                {b.h && <h3>{b.h}</h3>}
                {b.p && <p>{b.p}</p>}
              </div>
            ))
          ) : failed ? (
            <p>{T.failed[lang]}</p>
          ) : (
            <div className={s.skel}>
              {[92, 100, 84, 96, 70].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}
            </div>
          )}
        </div>

        <h3 className={s.h}>{T.photos[lang]}</h3>
        <div className={s.photos}>
          {images.length
            ? images.map((im, i) => (
                <figure
                  key={i}
                  className={s.zoomable}
                  role="button"
                  tabIndex={0}
                  aria-label={lang === "hi" ? "तस्वीर बड़ी करें" : "Enlarge image"}
                  onClick={() => { haptic(6); setZoom(i); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setZoom(i); } }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url} alt="" loading="lazy" />
                  {im.credit && <figcaption>{im.credit}</figcaption>}
                </figure>
              ))
            : Array.from({ length: 5 }, (_, i) => (
                <figure key={i} className={s.empty}><ImageSquare size={34} /></figure>
              ))}
        </div>
        {next && <div className={s.tail} />}
      </div>

      <AnimatePresence>
        {zoom !== null && images.length > 0 && (
          <ImageLightbox images={images.map((im) => im.url)} index={zoom} alt={name} onClose={() => setZoom(null)} />
        )}
      </AnimatePresence>

      {next && (
        <div className={cx(s.foot, "above-tabbar")}>
          <button className={s.next} onClick={() => { haptic(8); go("sacred", { state: stateRef.id, temple: next.id }); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${H}/t/${next.id}.webp`} alt="" />
            <span><small>{T.next[lang]}</small><b>{next.name}</b></span>
            <ArrowRight size={18} weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}
