"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CaretLeft, MagnifyingGlass } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { serif } from "../fonts/serif";
import { useCatalog, getLibrary, tr, type Article } from "@/lib/catalog";
import s from "./library.module.css";

/**
 * Spiritual Library, editorial: photographs lead, words are few.
 *
 * Home is a featured carousel, photo tiles by topic and three photo rails; a
 * topic opens as a banner over a two-column grid; a reading opens as a hero
 * photo with the text rising over it on a sheet. Articles come from
 * library_articles (useCatalog(getLibrary)). The long-form temple profiles
 * (public/library/temples.json) are not shown: their text is unfinished.
 */

type Lang = "en" | "hi";
type TopicId = "deities" | "festivals" | "practice" | "wisdom" | "jyotish";

const TOPICS: { id: TopicId; en: string; hi: string }[] = [
  { id: "deities", en: "Deities", hi: "देवी-देवता" },
  { id: "festivals", en: "Festivals", hi: "पर्व" },
  { id: "practice", en: "Practice", hi: "साधना" },
  { id: "wisdom", en: "Wisdom", hi: "ज्ञान" },
  { id: "jyotish", en: "Astrology", hi: "ज्योतिष" },
];
const topicName = (id: string, lang: Lang) => {
  const t = TOPICS.find((x) => x.id === id);
  if (t) return lang === "hi" ? t.hi : t.en;
  // a category the database has but this list does not: its id in plain words
  const words = id.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// Stories that lead the carousel, and the photo that stands for each topic.
// Matched by the start of the English title; anything missing falls back.
const FEATURED = ["Who is Mahadev", "Diwali, the Festival of Light", "What is Meditation", "Navratri, the Nine Nights", "The Four Paths of Yoga"];
const COVER: Record<string, string> = {
  deities: "Who is Mahadev",
  festivals: "Holi, the Festival of Colour",
  practice: "Why We Do Aarti",
  wisdom: "What is Moksha",
  jyotish: "The Nine Grahas",
};

const T = {
  title: { en: "Spiritual Library", hi: "आध्यात्मिक पुस्तकालय" },
  search: { en: "Search the readings", hi: "लेख खोजें" },
  none: { en: "Nothing matches. Try another word.", hi: "कुछ नहीं मिला। कोई और शब्द लिखें।" },
  browse: { en: "Browse by topic", hi: "विषय चुनें" },
  quick: { en: "Quick reads", hi: "छोटे लेख" },
  deities: { en: "Know the deities", hi: "देवी-देवताओं को जानें" },
  festivals: { en: "Festivals of the year", hi: "वर्ष के पर्व" },
  more: { en: "Keep reading", hi: "और पढ़ें" },
  back: { en: "Back", hi: "वापस" },
};

/** "3 min" as the reader sees it, in the app's language. */
const readLabel = (read: string, lang: Lang) =>
  lang === "hi" ? `${read.replace(/min(s|utes?)?/i, "मिनट").trim()} में पढ़ें` : `${read} read`;

/** A narrower Cloudinary rendition; other URLs pass through untouched. */
const sized = (u: string, w: number) => u.replace("/upload/f_auto,q_auto/", `/upload/f_auto,q_auto,w_${w}/`);

// Each photo's shape, learned the first time it loads (the table carries no
// dimensions), so a frame drawn again later is right from its first paint.
const RATIO = new Map<string, number>();

/**
 * Never a blown-up crop: when the photo's shape is close to its frame's
 * (within 0.72 to 1.42 of it) it fills the frame, faces kept in view;
 * otherwise the whole photo shows over a soft blurred copy of itself.
 */
function Pic({ a, frame, w, onRatio }: { a: Article; frame: number; w: number; onRatio?: (r: number) => void }) {
  const src = a.image;
  const [ratio, setRatio] = useState<number | undefined>(() => (src ? RATIO.get(src) : undefined));
  const ref = useRef<HTMLImageElement>(null);

  const measure = (im: HTMLImageElement) => {
    if (!src || !im.naturalWidth || !im.naturalHeight) return;
    const r = im.naturalWidth / im.naturalHeight;
    RATIO.set(src, r);
    setRatio(r);
    onRatio?.(r);
  };
  // an image the browser already had may finish before React sees onLoad
  useEffect(() => {
    const im = ref.current;
    if (im && im.complete) measure(im);
    else if (src && RATIO.has(src)) onRatio?.(RATIO.get(src)!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  if (!src) return <span className={s.tint} style={{ background: a.tint }} />;
  const near = ratio === undefined || (ratio / frame > 0.72 && ratio / frame < 1.42);
  return (
    <>
      {!near && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={s.blur} src={sized(src, 60)} alt="" aria-hidden />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        className={cx(near ? s.fill : s.whole, ratio === undefined && s.pending)}
        src={sized(src, w)}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={(e) => measure(e.currentTarget)}
      />
    </>
  );
}

function Tile({ a, lang, shape = "sq", onOpen }: { a: Article; lang: Lang; shape?: "sq" | "tall"; onOpen: (id: string) => void }) {
  return (
    <button className={cx(s.tile, shape === "tall" && s.tall)} onClick={() => onOpen(a.id)}>
      <span className={s.tph}><Pic a={a} frame={shape === "tall" ? 0.72 : 1} w={520} /></span>
      <b>{tr(lang, a.title, a.title_hi)}</b>
      <em>{readLabel(a.read, lang)}</em>
    </button>
  );
}

type View = { kind: "home" } | { kind: "topic"; id: string } | { kind: "read"; id: string; from: "home" | "topic" };

export function LibraryScreen() {
  const { back, haptic, lang } = useApp();
  const items = useCatalog(getLibrary, []);
  const [view, setView] = useState<View>({ kind: "home" });
  const [lastTopic, setLastTopic] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [q, setQ] = useState("");
  const [slide, setSlide] = useState(0);
  const [heroRatio, setHeroRatio] = useState<number | null>(null);
  const featRef = useRef<HTMLDivElement>(null);
  const topicRef = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const t = (k: keyof typeof T) => T[k][lang];

  const by = (title: string) => items.find((a) => a.title.startsWith(title));
  const featured = useMemo(() => {
    const f = FEATURED.map((x) => items.find((a) => a.title.startsWith(x))).filter((a): a is Article => !!a);
    return f.length ? f : items.filter((a) => a.image).slice(0, 5);
  }, [items]);
  const cover = (id: string) => (COVER[id] ? by(COVER[id]) : undefined) ?? items.find((a) => a.category === id && a.image);

  // Topics come from the articles themselves: a topic shows only when it has
  // articles, in the usual order first, then any new category the database adds.
  const topics = useMemo(() => {
    const present = [...new Set(items.map((a) => a.category).filter(Boolean))];
    const known = TOPICS.map((x) => x.id as string).filter((id) => present.includes(id));
    return [...known, ...present.filter((id) => !known.includes(id))];
  }, [items]);

  const quick = useMemo(
    () => items.filter((a) => /^3/.test(a.read) && !featured.includes(a) && a.category !== "deities" && a.category !== "festivals").slice(0, 8),
    [items, featured],
  );
  const deities = useMemo(() => items.filter((a) => a.category === "deities" && !featured.includes(a)), [items, featured]);
  const festivals = useMemo(() => items.filter((a) => a.category === "festivals" && !featured.includes(a)), [items, featured]);

  const query = q.trim().toLowerCase();
  const hits = useMemo(
    () => (query
      ? items.filter((a) => `${a.title} ${a.sub} ${a.content} ${a.title_hi} ${a.sub_hi} ${a.content_hi}`.toLowerCase().includes(query))
      : []),
    [items, query],
  );

  const openTopic = (id: string) => {
    haptic(8);
    setLastTopic(id);
    setView({ kind: "topic", id });
    requestAnimationFrame(() => topicRef.current?.scrollTo({ top: 0 }));
  };
  const openRead = (id: string) => {
    haptic(8);
    setHeroRatio(null);
    setView((v) => ({ kind: "read", id, from: v.kind === "read" ? v.from : v.kind === "topic" ? "topic" : "home" }));
    requestAnimationFrame(() => readRef.current?.scrollTo({ top: 0 }));
  };
  const goBack = () => {
    haptic(6);
    if (view.kind === "read" && view.from === "topic" && lastTopic) setView({ kind: "topic", id: lastTopic });
    else setView({ kind: "home" });
  };
  const toggleFind = () => {
    haptic(6);
    if (finding) { setFinding(false); setQ(""); }
    else { setFinding(true); requestAnimationFrame(() => findRef.current?.focus()); }
  };
  const onFeatScroll = () => {
    const f = featRef.current;
    const first = f?.firstElementChild as HTMLElement | null;
    if (!f || !first) return;
    setSlide(Math.round(f.scrollLeft / (first.offsetWidth + 12)));
  };

  const rail = (title: string, list: Article[], shape: "sq" | "tall" = "sq") =>
    list.length > 0 && (
      <section className={s.sec}>
        <h3 className={s.secTitle}>{title}</h3>
        <div className={cx(s.rail, s.noBar)}>
          {list.map((a) => <Tile key={a.id} a={a} lang={lang} shape={shape} onOpen={openRead} />)}
        </div>
      </section>
    );

  const article = view.kind === "read" ? items.find((a) => a.id === view.id) : undefined;
  const topic = view.kind === "topic" ? view.id : null;

  return (
    <div className={cx(s.root, serif.variable, lang === "hi" && s.hi)}>
      {/* home stays mounted underneath, so coming back keeps its place */}
      <div className={cx(s.view, view.kind !== "home" && s.gone)}>
        <div className={s.head}>
          <button className={s.ic} onClick={back} aria-label={t("back")}><CaretLeft size={20} weight="bold" /></button>
          <h1 className={s.headTitle}>{t("title")}</h1>
          <button className={s.ic} onClick={toggleFind} aria-label={t("search")}><MagnifyingGlass size={20} weight="bold" /></button>
        </div>
        {finding && (
          <div className={s.find}>
            <MagnifyingGlass size={18} weight="bold" />
            <input ref={findRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} />
          </div>
        )}

        {query ? (
          hits.length ? (
            <div className={s.grid}>{hits.map((a) => <Tile key={a.id} a={a} lang={lang} onOpen={openRead} />)}</div>
          ) : (
            <p className={s.none}>{t("none")}</p>
          )
        ) : (
          <>
            {featured.length > 0 && (
              <>
                <div ref={featRef} className={cx(s.feat, s.noBar)} onScroll={onFeatScroll}>
                  {featured.map((a) => (
                    <button key={a.id} className={s.fcard} onClick={() => openRead(a.id)}>
                      <Pic a={a} frame={0.98} w={800} />
                      <span className={s.fcap}>
                        <small>{topicName(a.category, lang)}</small>
                        <b className={s.serif}>{tr(lang, a.title, a.title_hi)}</b>
                        <em>{readLabel(a.read, lang)}</em>
                      </span>
                    </button>
                  ))}
                </div>
                <div className={s.dots} aria-hidden>
                  {featured.map((a, i) => <i key={a.id} className={cx(i === slide && s.on)} />)}
                </div>
              </>
            )}

            {topics.length > 1 && (
              <section className={s.sec}>
                <h3 className={s.secTitle}>{t("browse")}</h3>
                <div className={s.topics}>
                  {topics.map((id, i) => {
                    const c = cover(id);
                    // an odd one out runs the full width, so the grid has no gap
                    const wide = topics.length % 2 === 1 && i === topics.length - 1;
                    return (
                      <button key={id} className={cx(s.topic, wide && s.wide)} onClick={() => openTopic(id)}>
                        {c && <Pic a={c} frame={wide ? 2.3 : 1.45} w={520} />}
                        <b>{topicName(id, lang)}</b>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {rail(t("quick"), quick)}
            {rail(t("deities"), deities, "tall")}
            {rail(t("festivals"), festivals)}
          </>
        )}
      </div>

      {topic && (
        <div ref={topicRef} className={s.view}>
          <div className={s.banner}>
            {cover(topic) && <Pic a={cover(topic)!} frame={1.56} w={900} />}
            <button className={s.back} onClick={goBack} aria-label={t("back")}><CaretLeft size={20} weight="bold" /></button>
            <h1 className={s.serif}>{topicName(topic, lang)}</h1>
          </div>
          <div className={s.grid}>
            {items.filter((a) => a.category === topic).map((a) => <Tile key={a.id} a={a} lang={lang} onOpen={openRead} />)}
          </div>
        </div>
      )}

      {article && (
        <div ref={readRef} className={s.view}>
          <div
            className={s.hero}
            style={heroRatio ? { aspectRatio: String(Math.min(1.7, Math.max(0.8, heroRatio))) } : { height: 340 }}
          >
            {article.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className={s.fill}
                src={sized(article.image, 1000)}
                alt=""
                onLoad={(e) => {
                  const im = e.currentTarget;
                  if (im.naturalWidth && im.naturalHeight) setHeroRatio(im.naturalWidth / im.naturalHeight);
                }}
              />
            ) : (
              <span className={s.tint} style={{ background: article.tint }} />
            )}
            <button className={s.back} onClick={goBack} aria-label={t("back")}><CaretLeft size={20} weight="bold" /></button>
          </div>
          <article className={s.art}>
            <p className={s.meta}>{topicName(article.category, lang)}<span>{readLabel(article.read, lang)}</span></p>
            <h1 className={s.serif}>{tr(lang, article.title, article.title_hi)}</h1>
            {tr(lang, article.sub, article.sub_hi) && <p className={cx(s.sub, s.serif)}>{tr(lang, article.sub, article.sub_hi)}</p>}
            {tr(lang, article.content, article.content_hi)
              .split(/\n\s*\n/)
              .map((p) => p.trim())
              .filter(Boolean)
              .map((p, i) => (
                <p key={i} className={cx(s.para, i === 0 && s.lead, i === 0 && lang === "en" && s.drop)}>{p}</p>
              ))}
          </article>
          {rail(t("more"), items.filter((x) => x.category === article.category && x.id !== article.id).slice(0, 6))}
        </div>
      )}
    </div>
  );
}
