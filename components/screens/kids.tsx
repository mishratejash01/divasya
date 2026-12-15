"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Backspace, CaretLeft, CaretRight, LockSimple, X } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { PageHeader } from "../page-header";
import { Ornament } from "../icons";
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

// ============================================================================
//  Kids Corner. Gita stories, little mantras and the two gentle rituals, on
//  brighter, rounder tiles with big touch targets for small fingers. It is
//  also where a parent turns kids mode on, and the only way back out of it:
//  while kids mode is on this screen is home, and leaving needs the PIN.
// ============================================================================

const HEADER_GRAD = "linear-gradient(135deg, #5B2160 0%, #2E0F32 100%)";
const HEADER_ART = "/illustrations/mushak.png";

// The home tiles' washes, so the chapter cards feel like the rest of the app.
const WASHES = ["#fff0e4", "#edf4f2", "#f5edf8", "#fff5d9", "#edf1fa", "#f9e9e9"];

// Simple, well-known mantras. `mantraId` names the same mantra in the Mala
// catalogue; it is passed only when that catalogue has it (see countOnMala).
const LITTLE_MANTRAS: { id: string; deva: string; translit: string; meaning: string; mantraId?: string }[] = [
  {
    id: "om",
    deva: "ॐ",
    translit: "Om",
    meaning: "The first sound of the universe. Say it slowly and feel calm inside.",
  },
  {
    id: "ganesha",
    deva: "ॐ गं गणपतये नमः",
    translit: "Om Gam Ganapataye Namah",
    meaning: "I bow to Lord Ganesha, who clears the way for every good beginning.",
    mantraId: "ganesha",
  },
  {
    id: "shiva",
    deva: "ॐ नमः शिवाय",
    translit: "Om Namah Shivaya",
    meaning: "I bow to Lord Shiva, the kind and peaceful one.",
    mantraId: "shiva",
  },
  {
    id: "harekrishna",
    deva: "हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥",
    translit: "Hare Krishna Hare Krishna, Krishna Krishna Hare Hare, Hare Rama Hare Rama, Rama Rama Hare Hare",
    meaning: "A joyful song of God's names that fills the heart with love.",
    mantraId: "harekrishna",
  },
  {
    id: "gayatri",
    deva: "ॐ भूर्भुवः स्वः । तत्सवितुर्वरेण्यं । भर्गो देवस्य धीमहि । धियो यो नः प्रचोदयात् ॥",
    translit: "Om Bhur Bhuvah Svah, Tat Savitur Varenyam, Bhargo Devasya Dhimahi, Dhiyo Yo Nah Prachodayat",
    meaning: "We think of God's bright light. May it make our minds bright and wise.",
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
  const scrollRef = useRef<HTMLDivElement>(null);

  const countOnMala = (id?: string) => {
    haptic(8);
    go("mala", id && mantras.some((m) => m.id === id) ? { mantraId: id } : undefined);
  };

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title="Kids Corner"
        subtitle="Stories, mantras and your own mandir"
        // in kids mode there is no way back to the grown-up app except the PIN
        onBack={kidsOn ? undefined : back}
        gradient={HEADER_GRAD}
        shadow="rgba(46,15,50,0.30)"
        art={kidsOn ? undefined : HEADER_ART}
        right={kidsOn ? (
          <button
            onClick={() => { haptic(6); setSheet("off"); }}
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] text-white"
            style={{ background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.32)" }}
          >
            <LockSimple size={15} weight="bold" />
            Exit kids mode
          </button>
        ) : undefined}
      />

      <div className="lg:mx-auto lg:max-w-5xl">
        {kidsOn && (
          <p className="gutter pt-4 font-display text-[18px] leading-snug text-ink">Namaste! What would you like to do today?</p>
        )}

        {/* the two rituals, big enough for small hands */}
        <div className="gutter grid grid-cols-2 gap-3 pt-4">
          <BigTile label="My Mandir" hint="Light a diya, ring the bell" art="/home/tools/my-mandir.webp" wash={WASHES[0]}
            onClick={() => { haptic(8); go("mandir"); }} />
          <BigTile label="Mala Jaap" hint="Count your mantra on the beads" art="/home/tools/mala-jaap.webp" wash={WASHES[1]}
            onClick={() => countOnMala()} />
        </div>

        {/* Gita for Kids */}
        <section className="gutter pt-7">
          <h2 className="font-display text-[19px] leading-tight text-ink">Gita for Kids</h2>
          <p className="mt-1 text-[13px] text-muted">Eighteen stories of Krishna and his friend Arjuna, one for every chapter.</p>
          <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {GITA_KIDS.map((c, i) => (
              <button
                key={c.n}
                onClick={() => { haptic(8); go("kids", { ch: c.n }); }}
                className="flex min-h-[128px] flex-col items-start rounded-2xl p-3.5 text-left transition-transform active:scale-[0.97]"
                style={{ background: WASHES[i % WASHES.length] }}
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white font-display text-[18px] tnum text-[var(--bhagwa-deep)]">
                  {c.n}
                </span>
                <span className="mt-2.5 font-display text-[15.5px] leading-snug text-ink">{c.title}</span>
                <span className="mt-1 text-[11px] leading-tight text-muted" translate="no">{c.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Little mantras */}
        <section className="gutter pt-8">
          <h2 className="font-display text-[19px] leading-tight text-ink">Little mantras</h2>
          <p className="mt-1 text-[13px] text-muted">Say one slowly, then count it on the mala.</p>
          <div className="mt-3.5 grid gap-3 lg:grid-cols-2">
            {LITTLE_MANTRAS.map((m) => (
              <div key={m.id} className="flex flex-col rounded-2xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--line-card)" }}>
                <div className={cx("font-deva leading-snug text-ink", m.deva.length < 4 ? "text-[44px]" : "text-[21px]")} translate="no" lang="sa">
                  {m.deva}
                </div>
                <div className="mt-1.5 text-[13px] leading-snug text-[var(--bhagwa-deep)]" translate="no">{m.translit}</div>
                <p className="mt-2 text-[14px] leading-relaxed text-ink">{m.meaning}</p>
                <button
                  onClick={() => countOnMala(m.mantraId)}
                  className="mt-3.5 min-h-12 self-start rounded-full px-5 text-[14px] btn-saffron"
                >
                  Count on the mala
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* for grown-ups: the switch */}
        {!kidsOn && (
          <section className="gutter pt-8">
            <div className="rounded-2xl p-4" style={{ background: "var(--surface-2)", border: "1px solid var(--line-card)" }}>
              <h2 className="font-display text-[17px] text-ink">Kids mode, for grown-ups</h2>
              <p className="measure mt-1.5 text-[13.5px] leading-relaxed text-ink">
                Handing the phone to a child? Kids mode keeps them here, with only Kids Corner, Mala and My Mandir. The store, payments, chat, astrology and your account stay hidden until you enter your PIN.
              </p>
              <button
                onClick={() => { haptic(8); setSheet("on"); }}
                className="mt-3.5 flex min-h-12 items-center gap-2 rounded-full px-5 text-[14px] btn-saffron"
              >
                <LockSimple size={16} weight="bold" />
                Turn on kids mode
              </button>
            </div>
          </section>
        )}
      </div>

      <AnimatePresence>
        {sheet === "on" && (
          <TurnOnSheet
            onClose={() => setSheet(null)}
            onDone={() => { setSheet(null); scrollRef.current?.scrollTo({ top: 0 }); }}
          />
        )}
        {sheet === "off" && <TurnOffSheet onClose={() => setSheet(null)} />}
      </AnimatePresence>
    </div>
  );
}

function BigTile({ label, hint, art, wash, onClick }: { label: string; hint: string; art: string; wash: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-[132px] flex-col items-center justify-center gap-1.5 rounded-2xl px-3 py-4 text-center transition-transform active:scale-[0.97]"
      style={{ background: wash }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art} alt="" className="h-16 w-16 object-contain" />
      <span className="font-display text-[16px] leading-tight text-ink">{label}</span>
      <span className="text-[11.5px] leading-snug text-muted">{hint}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
//  The chapter reader
// ---------------------------------------------------------------------------

function ChapterReader({ start }: { start: number }) {
  const { back, haptic, lang } = useApp();
  // Next and previous swap the chapter in place rather than stacking history,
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

  const v = verses ? kidsVerse(verses, c.verse, lang === "hi" ? "hi" : "en") : null;
  const goTo = (to: number) => {
    haptic(8);
    setN(to);
    scrollRef.current?.scrollTo({ top: 0 });
  };
  const prev = n > 1 ? GITA_KIDS[n - 2] : null;
  const next = n < GITA_KIDS.length ? GITA_KIDS[n] : null;

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto no-scrollbar screen-bottom" data-i18n-new>
      <PageHeader
        title={c.title}
        subtitle={`Chapter ${n} of 18`}
        onBack={back}
        gradient={HEADER_GRAD}
        shadow="rgba(46,15,50,0.30)"
        art="/illustrations/flute.png"
      />

      <article className="gutter pt-4 lg:mx-auto lg:max-w-3xl">
        <div className="eyebrow text-muted" translate="no">{c.name}</div>

        {/* the story */}
        <div className="mt-2 flex flex-col gap-3.5">
          {c.story.map((p, i) => (
            <p key={i} className="measure text-[16.5px] leading-[1.7] text-ink">{p}</p>
          ))}
        </div>

        {/* what we learn */}
        <div className="mt-6 rounded-2xl p-4" style={{ background: "var(--surface-2)", border: "1px solid var(--line-card)" }}>
          <div className="eyebrow text-[var(--bhagwa-deep)]">What we learn</div>
          <p className="mt-1.5 font-display text-[17px] leading-snug text-ink">{c.lesson}</p>
        </div>

        {/* verse to remember */}
        <div className="mt-4 rounded-2xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--line-card)" }}>
          <div className="flex items-baseline justify-between gap-3">
            <div className="eyebrow text-[var(--bhagwa-deep)]">Verse to remember</div>
            <div className="text-[12px] tnum text-muted">{`Bhagavad Gita ${c.verse}`}</div>
          </div>

          {verses === undefined && <p className="mt-3 text-[13px] text-muted">Opening the verse…</p>}
          {v && (
            <>
              <div className="mt-3 font-deva text-[19px] leading-[1.75] text-ink" translate="no" lang="sa">
                {v.sanskrit.map((l, i) => <div key={i}>{l}</div>)}
              </div>
              <div className="mt-2 text-[13px] leading-relaxed text-muted" translate="no">
                {v.translit.map((l, i) => <div key={i}>{l}</div>)}
              </div>
              <Ornament className="my-3.5 text-[var(--bhagwa)]" />
            </>
          )}

          <div className={cx(!v && "mt-3")}>
            <div className="eyebrow text-muted">In simple words</div>
            <p className="mt-1 text-[15.5px] leading-relaxed text-ink">{c.simple}</p>
          </div>
          {v && (
            <div className="mt-3">
              <div className="eyebrow text-muted">Meaning</div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-ink" lang={lang === "hi" ? "hi" : "en"}>{v.meaning}</p>
            </div>
          )}
        </div>

        {/* previous / next chapter */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {prev ? (
            <button onClick={() => goTo(prev.n)} className="flex min-h-[72px] items-center gap-2 rounded-2xl px-3 text-left" style={{ background: WASHES[(prev.n - 1) % WASHES.length] }}>
              <CaretLeft size={20} weight="bold" className="shrink-0 text-[var(--bhagwa-deep)]" />
              <span className="min-w-0">
                <span className="block text-[11.5px] text-muted">Previous chapter</span>
                <span className="block font-display text-[14px] leading-snug text-ink">{prev.title}</span>
              </span>
            </button>
          ) : <span />}
          {next ? (
            <button onClick={() => goTo(next.n)} className="flex min-h-[72px] items-center justify-end gap-2 rounded-2xl px-3 text-right" style={{ background: WASHES[(next.n - 1) % WASHES.length] }}>
              <span className="min-w-0">
                <span className="block text-[11.5px] text-muted">Next chapter</span>
                <span className="block font-display text-[14px] leading-snug text-ink">{next.title}</span>
              </span>
              <CaretRight size={20} weight="bold" className="shrink-0 text-[var(--bhagwa-deep)]" />
            </button>
          ) : (
            <button onClick={() => { haptic(8); back(); }} className="flex min-h-[72px] items-center justify-center rounded-2xl px-3 text-center font-display text-[14px] text-ink" style={{ background: WASHES[0] }}>
              All chapters
            </button>
          )}
        </div>
      </article>
    </div>
  );
}

// ---------------------------------------------------------------------------
//  Kids mode: on, off, and the forgotten PIN
// ---------------------------------------------------------------------------

function Sheet({ onClose, children, closable = true }: { onClose: () => void; children: React.ReactNode; closable?: boolean }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ background: "rgba(51,41,26,0.28)" }}
      onClick={closable ? onClose : undefined}
      data-i18n-new
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        className="surface relative w-full max-w-md rounded-t-[22px] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-5 sm:rounded-[22px]"
        initial={{ y: 40 }}
        animate={{ y: 0 }}
        exit={{ y: 40 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-muted">
          <X size={20} />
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
        title={first ? "Enter the PIN again" : "Choose a 4-digit PIN"}
        hint={first ? "Just to be sure you remember it." : "You will need it to leave kids mode. Keep it to yourself."}
        error={error}
        busy={busy}
        onComplete={onPin}
      />
    </Sheet>
  );
}

const MAX_TRIES = 5;
const COOL_OFF_MS = 30_000;

function TurnOffSheet({ onClose }: { onClose: () => void }) {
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
    if (ok) { haptic([12, 60, 12]); onClose(); return; }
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
      onClose();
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
        <h2 className="pr-10 font-display text-[19px] text-ink">For a grown-up</h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">Answer this to turn kids mode off. You can set a new PIN next time.</p>
        <div className="mt-5 text-center font-display text-[28px] tnum text-ink">{`What is ${q.a} × ${q.b}?`}</div>
        <input
          value={answer}
          onChange={(e) => { setAnswer(e.target.value.replace(/\D/g, "").slice(0, 3)); setError(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") check(); }}
          inputMode="numeric"
          autoFocus
          aria-label="Answer"
          className="mt-4 w-full rounded-2xl px-4 py-3.5 text-center text-[22px] tnum text-ink outline-none focus:border-[var(--bhagwa)]"
          style={{ border: "1px solid var(--line-strong)", background: "var(--surface)" }}
        />
        <p className="mt-2 min-h-5 text-center text-[13px] text-[var(--avoid)]" aria-live="polite">{error ?? ""}</p>
        <button onClick={check} disabled={!answer} className="mt-2 min-h-12 w-full rounded-2xl text-[14.5px] btn-saffron disabled:opacity-40">
          Check
        </button>
        <button onClick={() => { setMode("pin"); setError(null); }} className="mt-2 min-h-11 w-full text-[13px] text-muted">
          Use the PIN instead
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose}>
      <PinPad
        key={attempt}
        title="Enter your PIN"
        hint="The 4-digit PIN chosen when kids mode was turned on."
        error={waitS > 0 ? `Too many tries. Try again in ${waitS} seconds.` : error}
        busy={busy || waitS > 0}
        onComplete={onPin}
      />
      <button
        onClick={() => { haptic(6); setMode("question"); setError(null); setAnswer(""); setQ(grownUpQuestion()); }}
        className="mt-1 min-h-11 w-full text-center text-[13.5px] text-[var(--bhagwa-deep)]"
      >
        Forgot PIN?
      </button>
    </Sheet>
  );
}

/** Four dots over a big number pad. Calls onComplete once four digits are in;
 *  remount it (a new key) to start again. Desktop keys work too. */
function PinPad({ title, hint, error, busy, onComplete }: {
  title: string;
  hint: string;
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

  const key = "mx-auto grid h-[68px] w-[68px] place-items-center rounded-full text-[26px] tnum text-ink transition-colors active:bg-[var(--surface-3)] disabled:opacity-40";

  return (
    <div>
      <h2 className="pr-10 font-display text-[19px] text-ink">{title}</h2>
      <p className="mt-1 pr-6 text-[13.5px] leading-relaxed text-muted">{hint}</p>

      <div className="mt-5 flex justify-center gap-4" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-4 w-4 rounded-full transition-colors"
            style={i < pin.length
              ? { background: "var(--bhagwa)" }
              : { background: "transparent", border: "1.5px solid var(--line-strong)" }}
          />
        ))}
      </div>
      <p className="mt-3 min-h-5 text-center text-[13px] text-[var(--avoid)]" aria-live="polite">{error ?? ""}</p>

      <div className="mx-auto mt-2 grid max-w-[300px] grid-cols-3 gap-x-5 gap-y-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} onClick={() => { haptic(5); press(d); }} disabled={busy} className={key} style={{ background: "var(--surface-2)" }}>
            {d}
          </button>
        ))}
        <span />
        <button onClick={() => { haptic(5); press("0"); }} disabled={busy} className={key} style={{ background: "var(--surface-2)" }}>
          0
        </button>
        <button onClick={() => { haptic(4); del(); }} disabled={busy || !pin} aria-label="Delete" className={key}>
          <Backspace size={26} />
        </button>
      </div>
    </div>
  );
}
