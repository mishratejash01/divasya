"use client";

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, BookOpenText, CaretLeft, ChatCircleDots, Check, CheckCircle, Circle, FlowerLotus, HandHeart,
  Headphones, PencilSimpleLine, Scroll, SunHorizon, Target, type IconProps,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import s from "./journeys.module.css";

/* ------------------------------------------------------------------ *
 * Divine Transformation Journeys — structured multi-day sadhana.
 *
 * A journey is a fixed run of days; each day carries a few titled parts
 * whose labels differ by journey (a Hanuman day has a Story, a Gita day
 * a Verse, a Shiva day a Practice). Each part is a step the devotee marks
 * as done; completing the day moves the journey on. Progress and ticked
 * steps are kept on this device.
 *
 * Colour carries meaning only: green = completed, red = today (not done
 * yet), everything else black. Each journey's soft tint is its ground.
 * ------------------------------------------------------------------ */

type Part = { label: string; text: string };
type Journey = {
  id: string;
  title: string;
  name: string; // short name shown on cards and the hero
  mantra: string; // a short sacred line, in English letters
  tint: string; // the journey's soft ground
  line: string; // the progress track on that ground
  deityId: string; // artwork: /spot/deity-<id>.webp
  days: number;
  promise: string; // one-line invitation
  seedDone: number; // days already completed on first open
  dayTitles: string[]; // one real title per day
  details: Record<number, Part[]>; // authored parts, 1-indexed
};

const JOURNEYS: Journey[] = [
  {
    id: "hanuman",
    title: "21-Day Hanuman Courage",
    name: "Hanuman Courage",
    mantra: "Om Ham Hanumate Namah",
    tint: "#FDEEE6",
    line: "#F3CDBE",
    deityId: "hanuman",
    days: 21,
    promise: "Three weeks to trade fear for the fearless heart of Bajrangbali.",
    seedDone: 4,
    dayTitles: [
      "The First Step of Faith",
      "Naming Your Fear",
      "The Strength You Forgot",
      "Rising Before the Sun",
      "Seva Without Reward",
      "Crossing the Ocean",
      "Facing the Mountain",
      "The Calm in the Storm",
      "Devotion as Armour",
      "Lifting Others",
      "The Unshaken Mind",
      "Burning Away Doubt",
      "The Patience of the Brave",
      "The Roar Within",
      "Carrying the Whole Mountain",
      "The Humility of the Mighty",
      "When the Path Narrows",
      "The Heart of a Servant",
      "Fear Bows to Faith",
      "The Courage to Begin Again",
      "Ram in Every Breath",
    ],
    details: {
      1: [
        { label: "Story", text: "Before he leapt the ocean, Hanuman had forgotten his own power — until Jambavan reminded him who he was. Courage often begins with remembering." },
        { label: "Reflection", text: "What would you attempt today if you truly believed in your own strength?" },
        { label: "Meditation", text: "Sit five minutes. Breathing in, say 'Ram' within; breathing out, let your shoulders fall." },
        { label: "Action", text: "Do one small thing you have been avoiding out of fear. Only one." },
      ],
      2: [
        { label: "Story", text: "At Lanka's gate stood Lankini, the guardian of doubt. Hanuman did not argue — one steady blow, and the way opened." },
        { label: "Reflection", text: "Name the fear you meet most often. Named aloud, it loses half its size." },
        { label: "Meditation", text: "Picture the fear as a shape before you. Watch it grow smaller with every exhale." },
        { label: "Action", text: "Write one fear on paper. Read it once, then tear it up." },
      ],
      3: [
        { label: "Story", text: "The vanaras despaired at the sea's width. Hanuman alone grew until the ocean looked small — strength is a decision before it is a deed." },
        { label: "Reflection", text: "Where are you shrinking yourself to fit a fear that is smaller than you?" },
        { label: "Meditation", text: "Sit tall. With each breath imagine your chest filling with warm light, steady as a flame in still air." },
        { label: "Action", text: "Say yes to one thing today that your fear would refuse." },
      ],
      4: [
        { label: "Story", text: "Rising in the dark, Hanuman would chant Ram's name before the world awoke. The bravest hours are the quiet ones no one sees." },
        { label: "Reflection", text: "What would change if the first thing you touched each morning was your practice, not your phone?" },
        { label: "Meditation", text: "Before speaking to anyone today, take eleven slow breaths with the name 'Ram'." },
        { label: "Action", text: "Wake fifteen minutes earlier and sit in silence before the day claims you." },
      ],
      5: [
        { label: "Story", text: "Hanuman crossed the ocean, found Sita, and asked for nothing. His strength was never for himself — it was seva, service offered as worship." },
        { label: "Reflection", text: "Courage grown for your own sake tires quickly. Courage grown to serve never runs dry. Whom does yours serve?" },
        { label: "Meditation", text: "Sit ten minutes. On each breath, silently offer your day's effort: 'This is for you, Prabhu.'" },
        { label: "Action", text: "Help one person today without letting them know it was you." },
      ],
    },
  },
  {
    id: "gita",
    title: "28-Day Bhagavad Gita",
    name: "Bhagavad Gita",
    mantra: "Om Namo Bhagavate Vasudevaya",
    tint: "#EAF2F8",
    line: "#C7DCEA",
    deityId: "krishna",
    days: 28,
    promise: "One verse a day — Krishna's counsel on Kurukshetra, walked into your own life.",
    seedDone: 0,
    dayTitles: [
      "Arjuna's Doubt, Your Doubt",
      "The Eternal Self",
      "Action Without Attachment",
      "The Fire of Knowledge",
      "Renunciation and Work",
      "Steadying the Mind",
      "Knowing the Divine",
      "The Imperishable",
      "The Royal Secret",
      "Divine Glories",
      "The Cosmic Vision",
      "The Path of Love",
      "The Field and the Knower",
      "The Three Gunas",
      "The Eternal Tree",
      "Divine and Demonic",
      "Three Kinds of Faith",
      "Steadiness in Loss",
      "Duty as Worship",
      "The Witness Within",
      "Praise and Blame Alike",
      "Mastering Desire",
      "Faith That Steadies",
      "The Mind as Friend",
      "Seeing the One in All",
      "Letting Go of the Fruit",
      "Surrender and Peace",
      "The Song Made Yours",
    ],
    details: {
      1: [
        { label: "Verse", text: "\"Whence has this weakness come upon you at this critical hour?\" (2.2) — Krishna meets Arjuna's collapse not with pity but with a question." },
        { label: "Podcast", text: "'When the Bow Slips from Our Hands' (9 min)" },
        { label: "Challenge", text: "Notice the one moment today you want to put your 'bow' down. Stay in it a breath longer." },
        { label: "Journal", text: "What battle am I asking to be excused from? What is it really costing me?" },
      ],
      2: [
        { label: "Verse", text: "\"The wise grieve neither for the living nor the dead. Never was there a time I was not.\" (2.11–12)" },
        { label: "Podcast", text: "'The Part of You Nothing Can Touch' (11 min)" },
        { label: "Challenge", text: "When something rattles you today, ask: does this reach the self, or only the surface?" },
        { label: "Journal", text: "Name one thing I feared losing that, looked at closely, was never truly me." },
      ],
      3: [
        { label: "Verse", text: "\"You have a right to your action, never to its fruits.\" (2.47) — the whole Gita folded into a single line." },
        { label: "Podcast", text: "'Nishkaam Karma, in a Traffic Jam' (10 min)" },
        { label: "Challenge", text: "Do one task today fully, then release the outcome the moment it leaves your hands." },
        { label: "Journal", text: "Where does my peace depend on a result I cannot control?" },
      ],
      4: [
        { label: "Verse", text: "\"As a kindled fire reduces wood to ashes, the fire of knowledge burns all karma to ash.\" (4.37)" },
        { label: "Podcast", text: "'What Understanding Dissolves' (12 min)" },
        { label: "Challenge", text: "Catch one old story you tell about yourself and question whether it is still true." },
        { label: "Journal", text: "Which belief have I outgrown but still obey out of habit?" },
      ],
      5: [
        { label: "Verse", text: "\"He who works without attachment, offering his deeds to the Divine, is untouched by sin as a lotus leaf by water.\" (5.10)" },
        { label: "Podcast", text: "'The Lotus Leaf Mind' (10 min)" },
        { label: "Challenge", text: "Offer your busiest hour today silently to Krishna before you begin it." },
        { label: "Journal", text: "What would my work feel like if each task were a small offering, not a demand?" },
      ],
    },
  },
  {
    id: "shiva",
    title: "40-Day Shiva Sadhana",
    name: "Shiva Sadhana",
    mantra: "Om Namah Shivaya",
    tint: "#EFEEF7",
    line: "#D6D3E8",
    deityId: "shiva",
    days: 40,
    promise: "Forty days of stillness — dissolving, one layer at a time, into the calm of Kailash.",
    seedDone: 0,
    dayTitles: [
      "Stillness", "The Breath", "Letting Go", "The Witness", "Silence",
      "Ash and Impermanence", "The Inner Flame", "Dissolving the Ego", "The Sound of Om", "Emptiness",
      "Detachment", "The Third Eye", "Cool Moonlight", "Acceptance", "The Mountain Mind",
      "Non-Doing", "Between Two Thoughts", "Fearlessness", "The Eternal Now", "Surrender to Shakti",
      "The Dance of Change", "Solitude", "The Poison You Hold", "Grace", "The Formless",
      "Contentment", "The Silent Guru", "Watching Desire Pass", "The Unmoved Centre", "Compassion Unbound",
      "The Night of Shiva", "Dropping the Story", "Pure Presence", "The Sacred Ordinary", "Dissolving Edges",
      "The Light of Awareness", "Wholeness", "The Return to Source", "Boundless Peace", "You Are That",
    ],
    details: {
      1: [
        { label: "Theme", text: "Stillness — before the universe stirred, there was Shiva, unmoving. Everything you seek grows in quiet, not in noise." },
        { label: "Practice", text: "Sit ten minutes without adjusting, without reaching for anything. Let 'Om Namah Shivaya' rise and fall on its own." },
      ],
      2: [
        { label: "Theme", text: "The Breath — Shiva's first gift to a seeker is the breath itself, the bridge between the body and the boundless." },
        { label: "Practice", text: "Follow the breath at the tip of the nose for twelve rounds. When the mind wanders, return without blame." },
      ],
      3: [
        { label: "Theme", text: "Letting Go — Mahadev holds the whole cosmos yet clings to nothing. To carry lightly is its own kind of power." },
        { label: "Practice", text: "On each out-breath, silently set down one thing you are gripping — a worry, a wish, a grudge." },
      ],
      4: [
        { label: "Theme", text: "The Witness — the Mahayogi watches all that arises without being moved by it. You are the sky, not the passing weather." },
        { label: "Practice", text: "For ten minutes, name each thought softly — 'thinking' — and let it drift past like cloud over Kailash." },
      ],
      5: [
        { label: "Theme", text: "Silence — Shiva's deepest teaching was given in stillness, guru to disciple, without a single word." },
        { label: "Practice", text: "Keep five minutes of complete outer and inner silence. Do nothing. Seek nothing. Simply be present." },
      ],
    },
  },
];

/* Each part of a day becomes a step with a plain line icon. */
const ICON: Record<string, ComponentType<IconProps>> = {
  Story: BookOpenText, Reflection: ChatCircleDots, Meditation: FlowerLotus, Action: HandHeart,
  Verse: Scroll, Podcast: Headphones, Challenge: Target, Journal: PencilSimpleLine,
  Theme: SunHorizon, Practice: FlowerLotus,
};
const PART_NAME: Record<string, string> = { Podcast: "Listen" };

/** Reads as plain English: no dot or dash separators. */
const clean = (t: string) => t.replace(/ · /g, ": ").replace(/ — /g, ", ");

const art = (j: Journey) => `/spot/deity-${j.deityId}.webp`;

/* ---------------- saved progress ---------------- */
type Saved = { done: Record<string, number>; ticked: Record<string, number[]> };
const STORE = "divasya.journeys.v1";

function loadSaved(): Saved {
  const seed: Saved = { done: Object.fromEntries(JOURNEYS.map((j) => [j.id, j.seedDone])), ticked: {} };
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORE) : null;
    if (!raw) return seed;
    const v = JSON.parse(raw) as Partial<Saved>;
    return { done: { ...seed.done, ...(v.done ?? {}) }, ticked: v.ticked ?? {} };
  } catch {
    return seed;
  }
}

/* ---------------- the steps of one day ---------------- */
function Steps({ parts, ticked, onTick }: {
  parts: Part[];
  ticked?: Set<number>;
  onTick?: (i: number) => void;
}) {
  return (
    <ol className={s.steps}>
      {parts.map((p, i) => {
        const Ic = ICON[p.label] ?? Circle;
        const ok = !!ticked?.has(i);
        return (
          <li key={p.label + i} className={ok ? s.ok : undefined}>
            <span className={s.sic}><Ic size={24} /></span>
            <div>
              <b>{PART_NAME[p.label] ?? p.label}</b>
              <p>{clean(p.text)}</p>
              {onTick && (
                <button className={s.tick} onClick={() => onTick(i)}>
                  {ok ? <CheckCircle size={22} weight="fill" className={s.tickOn} /> : <Circle size={22} weight="bold" />}
                  {ok ? "Done" : "Mark as done"}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function JourneysScreen() {
  const { back, haptic } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [sheetDay, setSheetDay] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { window.localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* private mode: progress lives for the session */ }
  }, [saved]);

  const journey = openId ? JOURNEYS.find((j) => j.id === openId) ?? null : null;

  /* ---------------- LIST ---------------- */
  if (!journey) {
    return (
      <div className={s.screen}>
        <div className={s.head}>
          <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
          <b>Journeys</b>
          <span className={s.ic} />
        </div>
        <div className={`${s.scroll} no-scrollbar screen-bottom`}>
          <div className={s.cards}>
            {JOURNEYS.map((j) => {
              const d = saved.done[j.id] ?? 0;
              const pct = Math.round((d / j.days) * 100);
              return (
                <button
                  key={j.id}
                  className={s.card}
                  style={{ "--tint": j.tint, "--line": j.line } as CSSProperties}
                  onClick={() => { haptic(8); setOpenId(j.id); }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={art(j)} alt="" />
                  <span className={s.days}>{j.days} days</span>
                  <b>{j.name}</b>
                  <p>{clean(j.promise)}</p>
                  <span className={s.prog}><i style={{ width: `${pct}%` }} /></span>
                  <span className={s.state}>
                    {d ? <span className={s.g}>{d} of {j.days} days completed</span> : <span>Not started yet</span>}
                    <em>{d ? "Continue" : "Begin"}<ArrowRight size={15} weight="bold" /></em>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- ONE JOURNEY ---------------- */
  const j = journey;
  const done = saved.done[j.id] ?? 0;
  const finished = done >= j.days;
  const today = Math.min(done + 1, j.days);
  const pct = Math.round((done / j.days) * 100);
  const key = `${j.id}-${today}`;
  const parts = j.details[today];
  const ticked = new Set(saved.ticked[key] ?? []);
  const ready = finished || !parts || ticked.size >= parts.length;

  const tick = (i: number) => {
    haptic(10);
    setSaved((v) => {
      const t = new Set(v.ticked[key] ?? []);
      if (t.has(i)) t.delete(i); else t.add(i);
      return { ...v, ticked: { ...v.ticked, [key]: [...t] } };
    });
  };

  const complete = () => {
    if (!ready) {
      haptic(20);
      const first = bodyRef.current?.querySelector(`.${s.steps} li:not(.${s.ok})`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    haptic([12, 40, 12]);
    setSaved((v) => ({ ...v, done: { ...v.done, [j.id]: Math.min((v.done[j.id] ?? 0) + 1, j.days) } }));
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const tapDay = (n: number) => {
    haptic(6);
    if (n === today && !finished) {
      const el = todayRef.current, box = bodyRef.current;
      if (el && box) box.scrollTo({ top: el.offsetTop - 20, behavior: "smooth" });
      return;
    }
    setSheetDay(n);
  };

  const weeks: number[][] = [];
  for (let w = 0; w * 7 < j.days; w++) {
    const row: number[] = [];
    for (let n = w * 7 + 1; n <= Math.min(j.days, w * 7 + 7); n++) row.push(n);
    weeks.push(row);
  }

  const sheetParts = sheetDay ? j.details[sheetDay] : undefined;
  const sheetDone = sheetDay != null && sheetDay <= done;

  return (
    <div className={s.screen}>
      <div ref={bodyRef} className={`${s.scroll} ${s.one} no-scrollbar`} style={{ "--tint": j.tint } as CSSProperties}>
        <div className={s.hero}>
          <button className={`${s.ic} ${s.back}`} onClick={() => { setOpenId(null); setSheetDay(null); }} aria-label="All journeys">
            <CaretLeft size={20} weight="bold" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={art(j)} alt="" />
          <h1>{j.name}</h1>
          <p className={s.mantra}>{j.mantra}</p>
          <div className={s.meter}>
            <span className={`${s.prog} ${s.big}`}><i style={{ width: `${pct}%` }} /></span>
            <p><b>{done} of {j.days}</b> days completed</p>
          </div>
        </div>

        <div ref={todayRef} className={s.todayhead}>
          {finished ? (
            <>
              <h2>Journey complete</h2>
              <p className={s.ttl}>All {j.days} days completed</p>
            </>
          ) : (
            <>
              <h2>Day {today}</h2>
              <p className={s.ttl}>{j.dayTitles[today - 1]}</p>
            </>
          )}
        </div>
        {!finished && (parts
          ? <Steps parts={parts} ticked={ticked} onTick={tick} />
          : <p className={s.soon}>The reading for this day is being written. Sit quietly with today&apos;s title, and come back tomorrow.</p>)}

        {/* the path, week by week: green = completed, red ring = today, plain number = coming up */}
        <h3 className={s.h}>Your path</h3>
        <div className={s.weeks}>
          {weeks.map((row, w) => (
            <div key={w} className={s.week}>
              <span>Week {w + 1}</span>
              <div>
                {row.map((n) => {
                  const st = n <= done ? s.done : n === today && !finished ? s.today : "";
                  return (
                    <button key={n} className={`${s.dot} ${st}`} onClick={() => tapDay(n)} aria-label={`Day ${n}`}>
                      {n <= done ? <Check size={14} weight="bold" /> : n}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className={s.key}>
          <span><i className={s.done} />Done</span>
          <span><i className={s.today} />Today</span>
        </div>
      </div>

      <div className={`${s.foot} above-tabbar`}>
        {finished ? (
          <p className={s.fin}>{j.days} days of practice completed</p>
        ) : (
          <button className={`${s.cta} ${ready ? "" : s.wait}`} onClick={complete}>
            {ready ? `Complete day ${today}` : `Finish the steps to complete day ${today}`}
          </button>
        )}
      </div>

      {/* a past or coming day, read in a sheet */}
      <AnimatePresence>
        {sheetDay != null && (
          <motion.div
            className={s.sheet}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
            onClick={() => setSheetDay(null)}
          >
            <motion.div
              className={s.sheetbox}
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <i className={s.grab} />
              <div className={`${s.sbody} no-scrollbar`}>
                <span className={s.sday}>Day {sheetDay}</span>
                <h2>{j.dayTitles[sheetDay - 1]}</h2>
                {sheetDone ? (
                  <>
                    <p className={`${s.sst} ${s.g}`}>Completed</p>
                    {sheetParts && <Steps parts={sheetParts} />}
                  </>
                ) : (
                  <p className={s.sst}>Opens after day {sheetDay - 1} is completed</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
