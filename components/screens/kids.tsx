"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Backspace, CaretLeft, CaretRight, LockSimple, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { once, showKidsStory } from "@/lib/feel";
import { localDay } from "@/lib/feel-moments";
import { cx } from "../ui";
import { useCatalog, getMantras } from "@/lib/catalog";
import { MANTRAS } from "@/lib/demo";
import { GITA_KIDS, kidsVerse, loadGitaVerses, type GitaSourceVerse, type KidsChapter } from "@/lib/gita-kids";
import {
  disableKidsMode,
  enableKidsMode,
  grownUpQuestion,
  isValidPin,
  resetKidsMode,
  useKidsMode,
} from "@/lib/kids";
import s from "./kids.module.css";

// ============================================================================
//  Kids Corner. Gita stories, little mantras and the two gentle rituals, on
//  big apricot cards with the art rising out of the top, sized for small
//  fingers. It is also where a parent turns kids mode on, and the only way
//  back out of it: while kids mode is on this screen is home, and leaving
//  needs the PIN.
// ============================================================================

// One picture per story, chosen from the app's own art to match what happens in it.
const ART: Record<number, [src: string, alt: string]> = {
  1: ["/guides/gita-pair.webp", "Arjuna kneels before Krishna"],
  2: ["/spot/cart.webp", "A lamp that keeps burning"],
  3: ["/home/ticker/sunrise.webp", "The sun rising for everyone"],
  4: ["/spot/deity-surya.webp", "Surya, the Sun, in his chariot"],
  5: ["/mandir/flowers/lotus.webp", "A lotus"],
  6: ["/spot/onb-name.webp", "A child sitting quietly with eyes closed"],
  7: ["/mala/sphatik.webp", "Pearls on a thread"],
  8: ["/mala/tulsi.webp", "A tulsi mala"],
  9: ["/spot/darshan-done.webp", "Hands offering flowers"],
  10: ["/spot/deity-krishna.webp", "Krishna playing the flute"],
  11: ["/spot/deity-vishnu.webp", "Vishnu, the whole universe"],
  12: ["/spot/deity-radhakrishna.webp", "Radha and Krishna"],
  13: ["/home/ticker/sunset.webp", "The one sun lighting the world"],
  14: ["/home/ticker/tithi.webp", "The moon changing its shape"],
  15: ["/mandir/flowers/belpatra.webp", "Leaves of a holy tree"],
  16: ["/spot/punya.webp", "A treasure of gold and a lotus"],
  17: ["/home/tools/online-puja.webp", "A plate of offerings"],
  18: ["/mandir/inst/shankh.webp", "A conch shell"],
};

// Simple, well-known mantras. `mantraId` names the same mantra in the Mala
// catalogue; it is passed only when that catalogue has it (see countOnMala).
const LITTLE_MANTRAS: { id: string; deva: string; meaning: string; art?: string; mantraId?: string }[] = [
  {
    id: "om",
    deva: "ॐ",
    meaning: "The first sound of the universe. Say it slowly and feel calm inside.",
  },
  {
    id: "ganesha",
    deva: "ॐ गं गणपतये नमः",
    meaning: "I bow to Lord Ganesha, who clears the way for every good beginning.",
    art: "/spot/deity-ganesha.webp",
    mantraId: "ganesha",
  },
  {
    id: "shiva",
    deva: "ॐ नमः शिवाय",
    meaning: "I bow to Lord Shiva, the kind and peaceful one.",
    art: "/spot/deity-shiva.webp",
    mantraId: "shiva",
  },
  {
    id: "harekrishna",
    deva: "हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥",
    meaning: "A joyful song of God's names that fills the heart with love.",
    art: "/spot/deity-radhakrishna.webp",
    mantraId: "harekrishna",
  },
  {
    id: "gayatri",
    deva: "ॐ भूर्भुवः स्वः । तत्सवितुर्वरेण्यं । भर्गो देवस्य धीमहि । धियो यो नः प्रचोदयात् ॥",
    meaning: "We think of God's bright light. May it make our minds bright and wise.",
    art: "/spot/deity-surya.webp",
    mantraId: "gayatri",
  },
];

export function KidsScreen() {
  const { screen } = useApp();
  // The app shell renders this screen for any route kids mode does not allow,
  // so read a chapter only when the route really is ours.
  const raw = screen.name === "kids" ? (screen.params as { ch?: unknown } | undefined)?.ch : undefined;
  const chapter = GITA_KIDS.find((c) => c.n === Number(raw));
  return chapter ? <ChapterReader key={chapter.n} start={chapter.n} /> : <KidsHome />;
}

// ---------------------------------------------------------------------------
//  The corner itself
// ---------------------------------------------------------------------------

function KidsHome() {
  const { back, go, haptic } = useApp();
  const kidsOn = useKidsMode();
  const mantras = useCatalog(getMantras, MANTRAS);
  const [sheet, setSheet] = useState<null | "on" | "off">(null);
  const [toast, setToast] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const countOnMala = (id?: string) => {
    haptic(8);
    go("mala", id && mantras.some((m) => m.id === id) ? { mantraId: id } : undefined);
  };

  return (
    <div className={s.page} data-i18n-new>
      <div ref={scrollRef} className={cx(s.scroll, kidsOn && s.bare, "no-scrollbar")}>
        <div className={s.wrap}>
          {/* title only; in kids mode there is no way back to the grown-up app except the PIN */}
          {kidsOn ? (
            <div className={s.head}>
              <h1>Kids Corner</h1>
              <button className={s.exit} onClick={() => { haptic(6); setSheet("off"); }}>
                <LockSimple size={16} weight="bold" />
                Exit kids mode
              </button>
            </div>
          ) : (
            <div className={s.head}>
              <div className={s.left}>
                <button className={s.ic} onClick={back} aria-label="Back">
                  <CaretLeft size={20} weight="bold" />
                </button>
                <h1>Kids Corner</h1>
              </div>
            </div>
          )}

          {/* the two rituals, big enough for small hands */}
          <div className={s.rituals}>
            <button className={s.tile} onClick={() => { haptic(8); go("mandir"); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/tools/my-mandir.webp" alt="" />
              <b>My Mandir</b>
              <span>Light a lamp, ring the bell</span>
            </button>
            <button className={s.tile} onClick={() => countOnMala()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/tools/mala-jaap.webp" alt="" />
              <b>Mala Jaap</b>
              <span>Count your mantra on the beads</span>
            </button>
          </div>

          {/* Gita for Kids */}
          <h2 className={s.h}>Gita for Kids</h2>
          <div className={s.stories}>
            {GITA_KIDS.map((c) => {
              const [src, alt] = ART[c.n];
              return (
                <button key={c.n} className={s.story} onClick={() => { haptic(8); go("kids", { ch: c.n }); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={alt} className={cx(c.n === 1 && s.wide)} />
                  <b>{c.title}</b>
                </button>
              );
            })}
          </div>

          {/* Little mantras */}
          <h2 className={s.h}>Little mantras</h2>
          <div className={s.mantras}>
            {LITTLE_MANTRAS.map((m) => (
              <div key={m.id} className={s.mantra}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.art && <img src={m.art} alt="" />}
                <span className={cx(s.deva, m.deva.length < 4 && s.big)} translate="no" lang="sa">{m.deva}</span>
                <p>{m.meaning}</p>
                <button className={s.btn} onClick={() => countOnMala(m.mantraId)}>
                  Count on the mala
                </button>
              </div>
            ))}
          </div>

          {/* for grown-ups: the switch */}
          {!kidsOn && (
            <div className={s.grown}>
              <h2>Kids mode, for grown-ups</h2>
              <p>
                Handing the phone to a child? Kids mode keeps them here, with only Kids Corner, Mala Jaap and My Mandir. The store, payments, chat, astrology and your account stay hidden until you enter your PIN.
              </p>
              <button className={s.btn} onClick={() => { haptic(8); setSheet("on"); }}>
                <LockSimple size={16} weight="bold" />
                Turn on kids mode
              </button>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {sheet === "on" && (
          <TurnOnSheet
            onClose={() => setSheet(null)}
            onDone={() => { setSheet(null); scrollRef.current?.scrollTo({ top: 0 }); setToast("Kids mode is on"); }}
          />
        )}
        {sheet === "off" && (
          <TurnOffSheet
            onClose={() => setSheet(null)}
            onDone={() => { setSheet(null); scrollRef.current?.scrollTo({ top: 0 }); setToast("Kids mode is off"); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            className={cx(s.toast, kidsOn && s.bare)}
            role="status"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  The story reader
// ---------------------------------------------------------------------------

function ChapterReader({ start }: { start: number }) {
  const { back, haptic, lang } = useApp();
  const kidsOn = useKidsMode();
  // Next and previous swap the story in place rather than stacking history,
  // so one back always returns to the list.
  const [n, setN] = useState(start);
  const [verses, setVerses] = useState<Record<string, GitaSourceVerse> | null | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);
  const c = GITA_KIDS[n - 1] as KidsChapter;

  useEffect(() => {
    let on = true;
    loadGitaVerses().then((v) => { if (on) setVerses(v); });
    return () => { on = false; };
  }, []);

  // the story read to the end (its last line scrolled into view): stars burst
  // and a cheerful chime, once a day per story
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const end = endRef.current, box = scrollRef.current;
    if (!end || !box || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting) || box.scrollTop < 120) return;
      io.disconnect();
      if (once("kids-story", n, localDay())) showKidsStory({ title: c.title, art: ART[n][0] });
    }, { root: box, threshold: 1 });
    io.observe(end);
    return () => io.disconnect();
  }, [n, c.title]);

  const v = verses ? kidsVerse(verses, c.verse, lang === "hi" ? "hi" : "en") : null;
  const [vChap, vNum] = c.verse.split(".");
  const goTo = (to: number) => {
    haptic(8);
    setN(to);
    scrollRef.current?.scrollTo({ top: 0 });
  };
  const prev = n > 1 ? GITA_KIDS[n - 2] : null;
  const next = n < GITA_KIDS.length ? GITA_KIDS[n] : null;
  const [src, alt] = ART[n];

  return (
    <div className={s.page} data-i18n-new>
      <div ref={scrollRef} className={cx(s.scroll, kidsOn && s.bare, "no-scrollbar")}>
        <div className={s.hero}>
          <button className={cx(s.ic, s.solid)} onClick={back} aria-label="Back">
            <CaretLeft size={20} weight="bold" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} />
        </div>

        <article className={s.read}>
          <div className={s.chap}>{`Chapter ${n}`}</div>
          <h1>{c.title}</h1>
          <div className={s.text}>
            {c.story.map((p, i) => <p key={i}>{p}</p>)}
          </div>

          <div className={s.learn}>
            <span className={s.label}>What we learn</span>
            <p>{c.lesson}</p>
          </div>

          <div className={s.verse}>
            <span className={s.label}>Verse to remember</span>
            {v && v.sanskrit.length > 0 && (
              <div className={s.deva} translate="no" lang="sa">
                {v.sanskrit.map((l, i) => <div key={i}>{l}</div>)}
              </div>
            )}
            <div className={s.sub}>
              <span className={s.label}>In simple words</span>
              <p>{c.simple}</p>
            </div>
            {v?.meaning && (
              <div className={cx(s.sub, s.small)}>
                <span className={s.label}>Meaning</span>
                <p lang={lang === "hi" ? "hi" : "en"}>{v.meaning}</p>
              </div>
            )}
            <div ref={endRef} className={s.ref}>{`Bhagavad Gita, chapter ${vChap}, verse ${vNum}`}</div>
          </div>

          {next ? (
            <button className={s.next} onClick={() => goTo(next.n)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ART[next.n][0]} alt="" />
              <span className={s.t}>
                <span>Next story</span>
                <b>{next.title}</b>
              </span>
              <span className={s.go}><CaretRight size={22} weight="bold" /></span>
            </button>
          ) : (
            <button className={s.next} onClick={() => { haptic(8); back(); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/guides/gita-pair.webp" alt="" />
              <span className={s.t}>
                <span>You read every story</span>
                <b>Back to all stories</b>
              </span>
              <span className={s.go}><CaretRight size={22} weight="bold" /></span>
            </button>
          )}
          {prev && (
            <button className={s.prev} onClick={() => goTo(prev.n)}>
              <CaretLeft size={16} weight="bold" />
              {`Previous story: ${prev.title}`}
            </button>
          )}
        </article>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Kids mode: on, off, and the forgotten PIN
// ---------------------------------------------------------------------------

function Sheet({ onClose, children, closable = true }: { onClose: () => void; children: React.ReactNode; closable?: boolean }) {
  useEffect(() => {
    if (!closable) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closable, onClose]);

  return (
    <motion.div
      className={s.veil}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={closable ? onClose : undefined}
      data-i18n-new
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        className={s.sheet}
        initial={{ y: 40 }}
        animate={{ y: 0 }}
        exit={{ y: 40 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Close" className={cx(s.ic, s.x)}>
          <X size={20} weight="bold" />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function TurnOnSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { haptic } = useApp();
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onPin = async (pin: string) => {
    if (!first) { setFirst(pin); setError(null); haptic(6); return; }
    if (pin !== first) {
      haptic([20, 40, 20]);
      setFirst(null);
      setError("Those two PINs did not match. Please choose one again.");
      return;
    }
    setBusy(true);
    const ok = await enableKidsMode(pin).catch(() => false);
    setBusy(false);
    if (!ok) { setFirst(null); setError("Kids mode could not be turned on. Please try again."); return; }
    haptic([12, 60, 12]);
    onDone();
  };

  return (
    <Sheet onClose={onClose}>
      <PinPad
        key={first ? "confirm" : "set"}
        title={first ? "Enter the same PIN again" : "Choose a PIN for leaving kids mode"}
        error={error}
        busy={busy}
        onComplete={onPin}
      />
    </Sheet>
  );
}

const MAX_TRIES = 5;
const COOL_OFF_MS = 30_000;

function TurnOffSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { haptic } = useApp();
  const [mode, setMode] = useState<"pin" | "question">("pin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [q, setQ] = useState(grownUpQuestion);
  const [answer, setAnswer] = useState("");
  const wrong = useRef(0);

  // A little wait after several wrong tries, so guessing every PIN is no game.
  useEffect(() => {
    if (lockedUntil <= now) return;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [lockedUntil, now]);
  const waitS = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  const onPin = async (pin: string) => {
    if (waitS > 0) return;
    setBusy(true);
    const ok = await disableKidsMode(pin).catch(() => false);
    setBusy(false);
    if (ok) { haptic([12, 60, 12]); onDone(); return; }
    haptic([20, 40, 20]);
    wrong.current += 1;
    setAttempt((a) => a + 1);
    if (wrong.current >= MAX_TRIES) {
      wrong.current = 0;
      const until = Date.now() + COOL_OFF_MS;
      setLockedUntil(until);
      setNow(Date.now());
      setError("Too many tries. Please wait a little.");
    } else {
      setError("That PIN is not right. Please try again.");
    }
  };

  const check = () => {
    if (Number(answer.trim()) === q.answer && answer.trim() !== "") {
      haptic([12, 60, 12]);
      resetKidsMode();
      onDone();
      return;
    }
    haptic([20, 40, 20]);
    setAnswer("");
    setQ(grownUpQuestion());
    setError("Not quite. Here is another one.");
  };

  if (mode === "question") {
    return (
      <Sheet onClose={onClose}>
        <h2>For a grown-up</h2>
        <div className={s.q}>{`What is ${q.a} × ${q.b}?`}</div>
        <input
          value={answer}
          onChange={(e) => { setAnswer(e.target.value.replace(/\D/g, "").slice(0, 3)); setError(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") check(); }}
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          aria-label="Answer"
          className={s.ans}
        />
        <p className={s.err} aria-live="polite">{error ?? ""}</p>
        <button onClick={check} disabled={!answer} className={cx(s.btn, s.full)}>
          Check
        </button>
        <button onClick={() => { setMode("pin"); setError(null); }} className={s.link}>
          Use the PIN instead
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose}>
      <PinPad
        key={attempt}
        title="Enter your PIN to leave kids mode"
        error={waitS > 0 ? `Too many tries. Try again in ${waitS} seconds.` : error}
        busy={busy || waitS > 0}
        onComplete={onPin}
      />
      <button
        onClick={() => { haptic(6); setMode("question"); setError(null); setAnswer(""); setQ(grownUpQuestion()); }}
        className={s.link}
      >
        Forgot PIN?
      </button>
    </Sheet>
  );
}

/** Four dots over a big number pad. Calls onComplete once four digits are in;
 *  remount it (a new key) to start again. Desktop keys work too. */
function PinPad({ title, error, busy, onComplete }: {
  title: string;
  error: string | null;
  busy: boolean;
  onComplete: (pin: string) => void;
}) {
  const { haptic } = useApp();
  const [pin, setPin] = useState("");
  const sent = useRef(false);

  const press = useCallback((d: string) => {
    if (busy || sent.current) return;
    setPin((p) => (p.length < 4 ? p + d : p));
  }, [busy]);
  const del = useCallback(() => { if (!busy && !sent.current) setPin((p) => p.slice(0, -1)); }, [busy]);

  useEffect(() => {
    if (pin.length === 4 && isValidPin(pin) && !sent.current) {
      sent.current = true;
      onComplete(pin);
    }
  }, [pin, onComplete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") del();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, del]);

  return (
    <div>
      <h2>{title}</h2>

      <div className={s.dots} aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={cx(i < pin.length && s.on)} />)}
      </div>
      <p className={s.err} aria-live="polite">{error ?? ""}</p>

      <div className={cx(s.pad, busy && s.wait)}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} onClick={() => { haptic(5); press(d); }} disabled={busy}>
            {d}
          </button>
        ))}
        <span />
        <button onClick={() => { haptic(5); press("0"); }} disabled={busy}>
          0
        </button>
        <button onClick={() => { haptic(4); del(); }} disabled={busy || !pin} aria-label="Delete" className={s.del}>
          <Backspace size={28} />
        </button>
      </div>
    </div>
  );
}
