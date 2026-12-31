"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { Cormorant_Garamond } from "next/font/google";
import { ArrowLeft, ArrowRight, CaretDown, CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { ShareButton } from "../share-button";
import { gitaVerseText } from "@/lib/share-text";
import { once, showGitaChapter } from "@/lib/feel";
import { localDay } from "@/lib/feel-moments";
import s from "./gita.module.css";

/* ────────────────────────────────────────────────────────────────
   Bhagavad Gita: Sri Krishna speaking.

   The scene (Krishna and Arjuna), who is speaking this verse (read off
   the Sanskrit's own "uvacha" markers), and the verse itself arriving
   word by word. Listen reads it aloud and lights each word as it is
   said; the Sanskrit opens on request; the four authored verses carry
   a "Go deeper" set of swipe cards. The chapter line opens a picker:
   chapters, then a verse dial.
   ──────────────────────────────────────────────────────────────── */

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-cormorant",
});

type Acharya = { name: string; line: string };
type Modern = { area: string; line: string };

type Verse = {
  id: string;          // "2.47"
  ref: string;         // "Chapter 2, Verse 47"
  theme: string;       // one-line theme
  deva: string[];      // Sanskrit lines (Devanagari)
  translit: string[];  // transliteration lines
  translation: string; // clear English
  simple: string;      // plain, kind reading
  today: string;       // one concrete thing to do
  acharyas: Acharya[]; // Shankara, Ramanuja, Madhva
  modern: Modern[];    // career / relationships / mind
};

const VERSES: Verse[] = [
  {
    id: "2.47",
    ref: "Chapter 2, Verse 47",
    theme: "Do your work; release the fruit",
    deva: [
      "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।",
      "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥",
    ],
    translit: [
      "karmaṇy-evādhikāras te mā phaleṣu kadācana",
      "mā karma-phala-hetur bhūr mā te saṅgo 'stv akarmaṇi",
    ],
    translation:
      "You have a right to your actions alone, never to their fruits. Do not let the fruit be your motive, and do not be attached to inaction either.",
    simple:
      "Your effort is truly yours; the result never fully is — it also depends on time, others, and grace. So give the work your whole heart, but hold the outcome loosely. And don't swing the other way into doing nothing; the answer isn't to stop caring, it's to care without clinging.",
    today:
      "Pick one task today — an email, a workout, a difficult conversation — and do it as well as you can with no bargain attached to how it turns out. Notice how much lighter the doing feels when the result isn't riding on your shoulders.",
    acharyas: [
      { name: "Adi Shankaracharya", line: "Your claim is on the deed, not on its reward; craving the fruit only binds the doer to the wheel of action." },
      { name: "Ramanujacharya", line: "Act as loving service, offering the result to the Lord — then work is worship, not a wage you are owed." },
      { name: "Madhvacharya", line: "The fruit rests in the Lord's hands, not yours; do your duty and trust the giver to give rightly." },
    ],
    modern: [
      { area: "Career", line: "Focus on the quality of your work, not on the promotion — control the input, let the recognition follow." },
      { area: "Relationships", line: "Give love and honesty freely without keeping score of what returns to you." },
      { area: "Mental health", line: "Anxiety often lives in the gap between effort and outcome; guarding only the effort quiets it." },
    ],
  },
  {
    id: "2.48",
    ref: "Chapter 2, Verse 48",
    theme: "Steadiness is the real yoga",
    deva: [
      "योगस्थः कुरु कर्माणि सङ्गं त्यक्त्वा धनञ्जय।",
      "सिद्ध्यसिद्ध्योः समो भूत्वा समत्वं योग उच्यते॥",
    ],
    translit: [
      "yoga-sthaḥ kuru karmāṇi saṅgaṁ tyaktvā dhanañjaya",
      "siddhy-asiddhyoḥ samo bhūtvā samatvaṁ yoga ucyate",
    ],
    translation:
      "Established in yoga, perform your actions, O Arjuna, abandoning attachment and remaining even-minded in success and failure. This evenness of mind is called yoga.",
    simple:
      "Do your work from a steady, settled place inside — not tossed up by a win or crushed by a loss. That inner balance, holding the same calm whether things go your way or not, is itself the practice. Yoga here isn't a posture; it's a temperament you carry into everything you do.",
    today:
      "The next time something goes right and the next time something goes wrong today, pause for one breath before you react. Aim to meet both with the same steady face. That single even breath is a rep of the real yoga.",
    acharyas: [
      { name: "Adi Shankaracharya", line: "Evenness of mind toward gain and loss is yoga; acting from that balance purifies the heart for knowledge." },
      { name: "Ramanujacharya", line: "Stay poised in devotion while you act, unshaken by results, and the act itself becomes a path to the Divine." },
      { name: "Madhvacharya", line: "Equanimity comes from knowing the Lord orders all outcomes; resting in that, one works without agitation." },
    ],
    modern: [
      { area: "Career", line: "Ride neither the high of a big win nor the low of a setback — steady operators outlast the spikes." },
      { area: "Relationships", line: "Meet good days and hard days with the same reliable presence; consistency is what people trust." },
      { area: "Mental health", line: "Emotional balance isn't feeling nothing — it's not being swept away, and it can be practised one breath at a time." },
    ],
  },
  {
    id: "4.7",
    ref: "Chapter 4, Verse 7",
    theme: "When goodness fades, the Divine returns",
    deva: [
      "यदा यदा हि धर्मस्य ग्लानिर्भवति भारत।",
      "अभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम्॥",
    ],
    translit: [
      "yadā yadā hi dharmasya glānir bhavati bhārata",
      "abhyutthānam adharmasya tadātmānaṁ sṛjāmy aham",
    ],
    translation:
      "Whenever righteousness declines and unrighteousness rises, O Bharata, then I manifest Myself.",
    simple:
      "Whenever what is right grows weak and what is wrong grows loud, the Divine doesn't stay distant — it steps into the world to set things right again. It's a promise that darkness is never the final word; goodness always finds a way to return, again and again, however long it takes.",
    today:
      "Look for the one small place today where you can be the return of goodness — a fair word, an honest choice, a stand for someone who can't stand for themselves. You don't have to fix the whole world; you just have to restore a little balance where you are.",
    acharyas: [
      { name: "Adi Shankaracharya", line: "The Lord, ever free, takes on form through His own power to protect dharma when it wanes." },
      { name: "Ramanujacharya", line: "Out of love for His devotees the Supreme descends in real form, not illusion, to be near and to rescue." },
      { name: "Madhvacharya", line: "The Lord's descents are full and real, undertaken to uphold the righteous and restore the moral order." },
    ],
    modern: [
      { area: "Career", line: "When a team or culture drifts, someone has to model integrity first — let that person be you." },
      { area: "Relationships", line: "When trust frays, a single honest, repairing gesture can turn the tide back toward good." },
      { area: "Mental health", line: "In your lowest seasons, hold the faith that the balance restores itself — no down phase is permanent." },
    ],
  },
  {
    id: "18.66",
    ref: "Chapter 18, Verse 66",
    theme: "Let go, take refuge, do not grieve",
    deva: [
      "सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज।",
      "अहं त्वां सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः॥",
    ],
    translit: [
      "sarva-dharmān parityajya mām ekaṁ śaraṇaṁ vraja",
      "ahaṁ tvāṁ sarva-pāpebhyo mokṣayiṣyāmi mā śucaḥ",
    ],
    translation:
      "Abandon all varieties of duty and simply surrender unto Me alone. I shall free you from all sins; do not grieve.",
    simple:
      "After all the teaching, the final word is tender: stop carrying the whole weight alone. Set down the endless list of what you must be and do, and simply hand your heart to the Divine in trust. 'I will take care of you — do not grieve' is a parent's promise, not a demand. Surrender here isn't defeat; it's rest.",
    today:
      "Name the one worry you've been gripping too tightly, and consciously set it down today — a breath, a prayer, a quiet 'I trust this to You.' Then act on what's actually yours to do, and leave the rest in kinder hands than your own.",
    acharyas: [
      { name: "Adi Shankaracharya", line: "Give up the sense of doership in all duties and rest in the Self; that knowing dissolves all bondage." },
      { name: "Ramanujacharya", line: "Take total refuge in the Lord as the sole means; He Himself becomes your deliverance — this is prapatti, loving surrender." },
      { name: "Madhvacharya", line: "Surrender fully to the supreme Lord, dependent on Him alone, and He lifts the devotee beyond all sin." },
    ],
    modern: [
      { area: "Career", line: "You cannot control every variable — do your part fully, then release the outcome and stop bracing for it." },
      { area: "Relationships", line: "Some things aren't yours to fix; trusting and letting go can heal what gripping tighter never will." },
      { area: "Mental health", line: "'Do not grieve' is permission to lay the burden down — surrender, here, is the deepest kind of rest." },
    ],
  },
];

/* The full Gita (chapters + all 700 verses: Sanskrit, transliteration,
   English and Hindi) is bundled at /public/gita.json and fetched on open.
   The four authored verses above are the "Go deeper" cards where they match. */
type GVerse = { s: string; t: string; e: string; h: string };
type GChapter = { n: number; count: number; deva: string; name: string; meaning: string };
type GitaData = { chapters: GChapter[]; verses: Record<string, GVerse> };
type Speaker = "krishna" | "arjuna" | "sanjaya" | "dhritarashtra";
type Lang = "en" | "hi";

const DEEP: Record<string, Verse> = Object.fromEntries(VERSES.map((v) => [v.id, v]));

// Go deeper for every verse: one file per chapter (public/gita-deep/ch<N>.json), fetched
// once when the chapter opens and kept for the session. The four verses above stay as written.
type DeepVerse = Pick<Verse, "theme" | "translation" | "simple" | "today" | "acharyas" | "modern">;
const DEEP_BY_CH: Record<number, Record<string, DeepVerse>> = {};
const DEEP_LOADING: Record<number, Promise<void> | undefined> = {};
function loadDeep(ch: number): Promise<void> {
  if (DEEP_BY_CH[ch]) return Promise.resolve();
  return (DEEP_LOADING[ch] ??= fetch(`/gita-deep/ch${ch}.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .then((d: Record<string, DeepVerse>) => { DEEP_BY_CH[ch] = d; })
    .catch(() => { DEEP_LOADING[ch] = undefined; }));
}
const deepOf = (key: string): DeepVerse | null => DEEP[key] ?? DEEP_BY_CH[Number(key.split(".")[0])]?.[key] ?? null;

const WHO: Record<Speaker, Record<Lang, string>> = {
  krishna: { en: "Sri Krishna says", hi: "श्रीकृष्ण कहते हैं" },
  arjuna: { en: "Arjuna says", hi: "अर्जुन कहते हैं" },
  sanjaya: { en: "Sanjaya says", hi: "संजय कहते हैं" },
  dhritarashtra: { en: "Dhritarashtra asks", hi: "धृतराष्ट्र पूछते हैं" },
};

const T = {
  title: { en: "Bhagavad Gita", hi: "भगवद् गीता" },
  art: { en: "Sri Krishna speaking to Arjuna", hi: "श्रीकृष्ण अर्जुन से कहते हुए" },
  where: { en: (c: number, v: number) => `Chapter ${c}, verse ${v}`, hi: (c: number, v: number) => `अध्याय ${c}, श्लोक ${v}` },
  listen: { en: "Listen", hi: "सुनें" },
  pause: { en: "Pause", hi: "रोकें" },
  skOpen: { en: "Read it in Sanskrit", hi: "संस्कृत में पढ़ें" },
  skClose: { en: "Hide the Sanskrit", hi: "संस्कृत छिपाएँ" },
  deeper: { en: "Go deeper", hi: "और गहराई से" },
  prev: { en: "Previous verse", hi: "पिछला श्लोक" },
  next: { en: "Next verse", hi: "अगला श्लोक" },
  opening: { en: "Opening the Gita", hi: "गीता खुल रही है" },
  choose: { en: "Choose a chapter", hi: "अध्याय चुनें" },
  allChapters: { en: "All chapters", hi: "सभी अध्याय" },
  chapter: { en: (n: number) => `Chapter ${n}`, hi: (n: number) => `अध्याय ${n}` },
  verse: { en: "Verse", hi: "श्लोक" },
  hasDeep: { en: "This verse has a deeper reading", hi: "" },
  read: { en: (n: number) => `Read verse ${n}`, hi: (n: number) => `श्लोक ${n} पढ़ें` },
  back: { en: "Back", hi: "वापस" },
};

/** Who is speaking: the text marks where each speaker begins; the voice carries until the next mark. */
function speakersOf(d: GitaData): Record<string, Speaker> {
  const out: Record<string, Speaker> = {};
  let who: Speaker = "dhritarashtra";
  for (const c of d.chapters) {
    for (let n = 1; n <= c.count; n++) {
      const sk = d.verses[`${c.n}.${n}`]?.s ?? "";
      if (/श्रीभगवानुवाच/.test(sk)) who = "krishna";
      else if (/अर्जुन\s*उवाच/.test(sk)) who = "arjuna";
      else if (/सञ्जय\s*उवाच/.test(sk)) who = "sanjaya";
      else if (/धृतराष्ट्र\s*उवाच/.test(sk)) who = "dhritarashtra";
      out[`${c.n}.${n}`] = who;
    }
  }
  return out;
}

// The verse each chapter is remembered by, shown on its chapter-complete card.
const KEY_VERSE: Record<number, number> = {
  1: 28, 2: 47, 3: 19, 4: 7, 5: 18, 6: 5, 7: 7, 8: 7, 9: 22,
  10: 20, 11: 55, 12: 13, 13: 28, 14: 26, 15: 15, 16: 21, 17: 20, 18: 66,
};

const english = (e?: string) => (e || "").replace(/^\s*\d+\.\d+(?:-\d+)?\s*/, "").replace(/\s+/g, " ").trim();
const hindi = (h?: string) => (h || "").replace(/^\s*।।[\d.\-\s]+।।\s*/, "").replace(/।।\s*$/, "।").replace(/\s+/g, " ").trim();
const sanskritLines = (sk?: string) =>
  (sk || "").replace(/\|\|[^|]*\|\|/g, "").replace(/\|/g, "।")
    .split("\n").map((l) => l.trim())
    // drop the speaker line ("श्रीभगवानुवाच ।"), keep verses that merely contain "uvacha"
    .filter((l) => l && l !== "।" && !/^[^\s।]+(?:\s+[^\s।]+)?\s*(?:उवाच|ुवाच)\s*।?$/.test(l) && !/^\S*(?:उवाच|ुवाच)\s*।?$/.test(l));
const plain = (t: string) => t.replace(/ — /g, ", ");

const DEEP_ART = [
  { art: "/mandir/flowers/lotus.webp", tint: "#FCEDF1", title: "In simple words" },
  { art: "/home/ticker/sunrise.webp", tint: "#FCF3DA", title: "Use it today" },
  { art: "/home/trust/tradition.webp", tint: "#FBEADB", title: "What the great teachers said" },
  { art: "/guides/vastu.webp", tint: "#E8F1F9", title: "For your life now" },
] as const;

export function GitaScreen() {
  const { back, haptic, lang } = useApp();
  const L: Lang = lang === "hi" ? "hi" : "en";
  const [data, setData] = useState<GitaData | null>(null);
  const [pos, setPos] = useState({ ch: 2, vn: 47 });
  const [phase, setPhase] = useState<"" | "outL" | "outR">("");
  const [showSk, setShowSk] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [lit, setLit] = useState(-1);
  const [card, setCard] = useState(0);
  const [picker, setPicker] = useState<{ chapter: number | null } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeX = useRef<number | null>(null);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    let on = true;
    fetch("/gita.json").then((r) => r.json()).then((d: GitaData) => { if (on) setData(d); }).catch(() => {});
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.getVoices();
    return () => {
      on = false;
      if (timer.current) clearTimeout(timer.current);
      utterRef.current = null;
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const speakers = useMemo(() => (data ? speakersOf(data) : {}), [data]);
  const [, setDeepReady] = useState(0);
  useEffect(() => {
    let on = true;
    loadDeep(pos.ch).then(() => { if (on) setDeepReady((n) => n + 1); });
    return () => { on = false; };
  }, [pos.ch]);
  const { ch, vn } = pos;
  const key = `${ch}.${vn}`;
  const gv = data?.verses[key] ?? null;
  const chapter = data?.chapters.find((c) => c.n === ch) ?? null;
  const deep = L === "en" ? deepOf(key) : null;
  const who: Speaker = speakers[key] ?? "krishna";
  const text = !gv ? "" : L === "hi" ? hindi(gv.h) || english(gv.e) : deepOf(key)?.translation ?? english(gv.e);
  const words = text.split(" ").filter(Boolean);
  const deva = gv ? sanskritLines(gv.s) : [];
  const atStart = ch === 1 && vn === 1;
  const atEnd = !!data && ch === data.chapters.length && vn === (chapter?.count ?? 0);

  function stopVoice() {
    utterRef.current = null;
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setPlaying(false);
    setLit(-1);
  }

  // a language switch changes the verse on screen: a reading still going in
  // the old language stops (its word lights would no longer match)
  useEffect(() => {
    if (utterRef.current) stopVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L]);

  // Listen: the phone reads the verse aloud and each word lights as it is said.
  function listen() {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (utterRef.current) { stopVoice(); return; }
    const said = words.join(" ");
    const starts: number[] = [];
    let p = 0;
    words.forEach((w) => { starts.push(p); p += w.length + 1; });
    const u = new SpeechSynthesisUtterance(said);
    const vs = window.speechSynthesis.getVoices();
    u.voice = L === "hi"
      ? vs.find((v) => /hi-IN/i.test(v.lang)) ?? null
      : vs.find((v) => /en-IN/i.test(v.lang) && /male|ravi|rishi|prabhat/i.test(v.name))
        ?? vs.find((v) => /en-IN/i.test(v.lang)) ?? vs.find((v) => /^en/i.test(v.lang)) ?? null;
    u.lang = L === "hi" ? "hi-IN" : "en-IN";
    u.rate = 0.86;
    u.pitch = 0.9;
    u.onboundary = (e) => {
      if (e.name !== "word" || utterRef.current !== u) return;
      const i = starts.findIndex((st, k) => e.charIndex >= st && (k === starts.length - 1 || e.charIndex < starts[k + 1]));
      setLit(i);
    };
    u.onend = () => {
      if (utterRef.current !== u) return;
      setLit(words.length);
      setTimeout(() => { if (utterRef.current === u) stopVoice(); }, 600);
    };
    u.onerror = () => { if (utterRef.current === u) stopVoice(); };
    utterRef.current = u;
    window.speechSynthesis.speak(u);
    haptic(8);
    setLit(-1);
    setPlaying(true);
  }

  function moveTo(nc: number, nv: number, dir: number) {
    if (busy.current) return;
    stopVoice();
    busy.current = true;
    setPhase(dir > 0 ? "outL" : "outR");
    timer.current = setTimeout(() => {
      setPos({ ch: nc, vn: nv });
      setShowSk(false);
      setCard(0);
      setPhase("");
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      busy.current = false;
    }, 260);
  }

  // Next from a chapter's last verse: the chapter is read. Its card, with the
  // verse the chapter is remembered by, once a day per chapter.
  function chapterDone() {
    if (!data || !chapter || !once("gita-chapter", ch, localDay())) return;
    const kv = KEY_VERSE[ch];
    const v = kv ? data.verses[`${ch}.${kv}`] : null;
    if (!v) return;
    showGitaChapter({
      chapter: ch, name: chapter.meaning,
      verse: deepOf(`${ch}.${kv}`)?.translation ?? english(v.e),
      ref: T.where.en(ch, kv),
    });
  }

  function step(dir: number) {
    if (!data || !chapter || busy.current) return;
    if (dir > 0 && vn === chapter.count) chapterDone();
    let nc = ch, nv = vn + dir;
    if (nv < 1) {
      if (ch === 1) return;
      nc = ch - 1;
      nv = data.chapters.find((c) => c.n === nc)?.count ?? 1;
    } else if (nv > chapter.count) {
      if (ch === data.chapters.length) return;
      nc = ch + 1;
      nv = 1;
    }
    haptic(6);
    moveTo(nc, nv, dir);
  }

  const onDown = (e: RPointerEvent) => { swipeX.current = e.clientX; };
  const onUp = (e: RPointerEvent) => {
    const x = swipeX.current;
    swipeX.current = null;
    if (x !== null && Math.abs(e.clientX - x) > 60) step(e.clientX < x ? 1 : -1);
  };

  const onCards = () => {
    const el = cardsRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    setCard(Math.round(el.scrollLeft / (first.offsetWidth + 14)));
  };

  const openPicker = () => {
    haptic(8);
    setPicker({ chapter: ch });
    requestAnimationFrame(() => requestAnimationFrame(() => setSheetOpen(true)));
  };
  const closePicker = () => {
    setSheetOpen(false);
    setTimeout(() => setPicker(null), 300);
  };
  const pick = (nc: number, nv: number) => {
    haptic(10);
    closePicker();
    if (nc === ch && nv === vn) return;
    moveTo(nc, nv, nc * 1000 + nv > ch * 1000 + vn ? 1 : -1);
  };

  const deepCards = deep
    ? [
        [{ t: plain(deep.simple) }],
        [{ t: plain(deep.today) }],
        deep.acharyas.map((x) => ({ k: x.name, t: plain(x.line) })),
        deep.modern.map((x) => ({ k: x.area, t: plain(x.line) })),
      ] as { k?: string; t: string }[][]
    : null;

  return (
    <div className={cx(s.page, serif.variable)}>
      <div ref={bodyRef} className={cx(s.body, "no-scrollbar")}>
        <div className={s.hero}>
          <div className={s.head}>
            <button className={s.ic} onClick={back} aria-label={T.back[L]}><CaretLeft size={20} weight="bold" /></button>
            <b>{T.title[L]}</b>
            <span className={s.ic} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.art} src="/guides/gita-pair.webp" alt={T.art[L]} />
          <button className={s.where} onClick={openPicker} disabled={!data}>
            <span>{T.where[L](ch, vn)}</span>
            <CaretDown size={15} weight="bold" />
          </button>
        </div>

        {!gv ? (
          <p className={s.loading}>{T.opening[L]}</p>
        ) : (
          <>
            <div
              className={cx(s.speech, phase && s.out, phase === "outL" && s.outL, phase === "outR" && s.outR)}
              onPointerDown={onDown}
              onPointerUp={onUp}
              onPointerCancel={() => { swipeX.current = null; }}
            >
              <p className={cx(s.who, who === "krishna" && s.krishna)}>{WHO[who][L]}</p>
              <p key={`${key}-${L}`} className={cx(s.verse, L === "hi" && s.hi, playing && s.listening)}>
                {words.map((w, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span className={cx(i <= lit && s.lit)} style={{ animationDelay: `${180 + i * 55}ms` }}>{w}</span>
                  </Fragment>
                ))}
              </p>
              <div className={s.acts}>
                <button className={s.listen} onClick={listen}>
                  {playing ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
                  <span>{playing ? T.pause[L] : T.listen[L]}</span>
                </button>
                {/* the verse as shown: the Sanskrit, then the meaning in the reader's language */}
                <ShareButton
                  className={s.share}
                  text={() => gitaVerseText({ chapter: ch, verse: vn, sanskrit: deva, translation: text, lang: L })}
                />
              </div>
            </div>

            {deva.length > 0 && (
              <>
                <button className={cx(s.sk, showSk && s.open)} onClick={() => { setShowSk((v) => !v); haptic(5); }}>
                  {showSk ? T.skClose[L] : T.skOpen[L]}<CaretDown size={14} weight="bold" />
                </button>
                {showSk && (
                  <p className={s.deva}>
                    {deva.map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}
                  </p>
                )}
              </>
            )}

            {deepCards && (
              <>
                <h3 className={s.h}>{T.deeper[L]}</h3>
                <div key={key} ref={cardsRef} className={s.cards} onScroll={onCards}>
                  {deepCards.map((body, i) => (
                    <article key={i} className={s.dcard} style={{ "--i": i, "--tint": DEEP_ART[i].tint } as CSSProperties}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={DEEP_ART[i].art} alt="" />
                      <h4>{DEEP_ART[i].title}</h4>
                      {body.map((b, j) => (
                        <p key={j}>{b.k && <strong>{b.k}</strong>}{b.t}</p>
                      ))}
                    </article>
                  ))}
                </div>
                <div className={s.dots}>
                  {deepCards.map((_, i) => <i key={i} className={cx(i === card && s.on)} />)}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <div className={cx(s.foot, "above-tabbar")}>
        <button className={s.step} onClick={() => step(-1)} disabled={!data || atStart} aria-label={T.prev[L]}>
          <ArrowLeft size={18} weight="bold" />
        </button>
        <button className={cx(s.step, s.next)} onClick={() => step(1)} disabled={!data || atEnd}>
          {T.next[L]}<ArrowRight size={18} weight="bold" />
        </button>
      </div>

      {picker && data && (
        <div className={cx(s.sheet, sheetOpen && s.open)} onClick={(e) => { if (e.target === e.currentTarget) closePicker(); }}>
          <div className={s.sheetbox}>
            <i className={s.grab} />
            <div className={s.sheetbody}>
              {picker.chapter === null ? (
                <>
                  <b className={s.sheeth}>{T.choose[L]}</b>
                  <div className={s.chs}>
                    {data.chapters.map((c) => (
                      <button key={c.n} className={cx(c.n === ch && s.on)} onClick={() => { haptic(6); setPicker({ chapter: c.n }); }}>
                        <span className={s.n}>{c.n}</span>
                        <b className={L === "hi" ? "font-deva" : undefined}>{L === "hi" ? c.deva : c.meaning}</b>
                        <CaretRight size={16} weight="bold" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <VerseDial
                  key={picker.chapter}
                  chapter={data.chapters.find((c) => c.n === picker.chapter) ?? data.chapters[0]}
                  start={picker.chapter === ch ? vn : 1}
                  L={L}
                  haptic={haptic}
                  onBack={() => { haptic(5); setPicker({ chapter: null }); }}
                  onGo={(v) => pick(picker.chapter ?? ch, v)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* A dial: drag the numbers, the centre one grows; a soft tick on every verse. */
const W = 76;
function VerseDial({ chapter, start, L, haptic, onBack, onGo }: {
  chapter: GChapter; start: number; L: Lang;
  haptic: (p?: number | number[]) => void;
  onBack: () => void; onGo: (v: number) => void;
}) {
  const dial = useRef<HTMLDivElement>(null);
  const curRef = useRef(start);
  const raf = useRef(0);
  const [cur, setCur] = useState(start);

  const paint = () => {
    const d = dial.current;
    if (!d) return;
    const mid = d.scrollLeft + d.clientWidth / 2;
    for (const el of Array.from(d.children)) {
      const it = el as HTMLElement;
      const dx = Math.abs(it.offsetLeft + W / 2 - mid) / W;
      const k = Math.max(0, 1 - dx * 0.32);
      it.style.transform = `scale(${0.62 + 0.38 * k})`;
      it.style.opacity = String(Math.max(0.18, 1 - dx * 0.28));
    }
    const v = Math.min(chapter.count, Math.max(1, Math.round(d.scrollLeft / W) + 1));
    if (v !== curRef.current) { curRef.current = v; setCur(v); haptic(4); }
  };

  useEffect(() => {
    const d = dial.current;
    if (d) d.scrollLeft = (start - 1) * W;
    paint();
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deepHere = L === "en" && !!deepOf(`${chapter.n}.${cur}`);

  return (
    <>
      <div className={s.vhead}>
        <button onClick={onBack} aria-label={T.allChapters[L]}><CaretLeft size={18} weight="bold" /></button>
        <span>
          <small>{T.chapter[L](chapter.n)}</small>
          <b className={L === "hi" ? "font-deva" : undefined}>{L === "hi" ? chapter.deva : chapter.meaning}</b>
        </span>
      </div>
      <p className={s.dlabel}>{T.verse[L]}</p>
      <div className={s.dialWrap}>
        <div
          ref={dial}
          className={s.dial}
          onScroll={() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(paint); }}
        >
          {Array.from({ length: chapter.count }, (_, i) => i + 1).map((v) => (
            <button key={v} onClick={() => dial.current?.scrollTo({ left: (v - 1) * W, behavior: "smooth" })}>
              {v}
              {L === "en" && DEEP[`${chapter.n}.${v}`] && <i />}
            </button>
          ))}
        </div>
      </div>
      <p className={s.dnote}>{deepHere ? T.hasDeep[L] : ""}</p>
      <button className={s.go} onClick={() => onGo(cur)}>{T.read[L](cur)}</button>
    </>
  );
}
