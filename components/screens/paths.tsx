"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight, Barbell, BookOpen, CalendarCheck, CaretLeft, CaretRight, CheckCircle, Compass, Fire, Flag,
  FlowerLotus, HandHeart, Heart, MoonStars, MusicNotes, Plant, Scales, ShieldCheck,
  type Icon,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import s from "./paths.module.css";

/* ---------------------------------------------------------------------------
 *  Divine Paths — deity-led tracks that organise daily sadhana around a chosen
 *  focus. A list of softly tinted cards with the deity breaking out of the top;
 *  tapping one opens its page (what you will grow, the practices that link into
 *  the app, and a green "Begin" that becomes "You are on the X Path").
 * ------------------------------------------------------------------------- */

// The screens a practice can open. A subset of the app's ScreenName union, so
// each value passes straight to go() without a cast.
type Target = "mala" | "mandir" | "sandesh" | "festivals";

// Each practice wears the artwork of the screen it opens.
const PRACTICE: Record<Target, { label: string; art: string }> = {
  mala: { label: "Mala Jaap", art: "/home/tools/mala-jaap.webp" },
  mandir: { label: "My Mandir", art: "/home/tools/my-mandir.webp" },
  sandesh: { label: "Daily Sandesh", art: "/spot/journal.webp" },
  festivals: { label: "Festivals", art: "/home/tools/festivals.webp" },
};

type Focus = { icon: Icon; title: string; blurb: string };

type Path = {
  id: string;
  name: string;
  art: string;
  /** a wide two-figure artwork (Gita: Krishna and Arjuna) */
  pair?: boolean;
  tint: string;
  essence: string;
  intro: string;
  focus: Focus[];
  practices: { to: Target; sub: string }[];
};

const PATHS: Path[] = [
  {
    id: "shiva",
    name: "Shiva Path",
    art: "/spot/deity-shiva.webp",
    tint: "#EFEEF7",
    essence: "Stillness, surrender, and the courage to let the old self dissolve.",
    intro:
      "The still one at the heart of change. Walk with Mahadev to quiet the mind, sit in silence, and burn away what no longer serves you.",
    focus: [
      { icon: FlowerLotus, title: "Meditation", blurb: "Sit with the breath each day and let thought settle like silt in still water." },
      { icon: MoonStars, title: "Inner silence", blurb: "Guard a quiet hour. In stillness the noise of wanting slowly loosens its grip." },
      { icon: Fire, title: "Transformation", blurb: "Offer what is worn out to the fire, as an ascetic would, and walk on lighter." },
    ],
    practices: [
      { to: "mala", sub: "108 rounds of Om Namah Shivaya" },
      { to: "mandir", sub: "Light a diya and ring the bell" },
    ],
  },
  {
    id: "hanuman",
    name: "Hanuman Path",
    art: "/spot/deity-hanuman.webp",
    tint: "#FDEEE6",
    essence: "Devotion turned to strength: discipline, service and fearlessness.",
    intro:
      "Devotion with muscle. Walk with Bajrangbali to build steadiness of body and mind, keep your vows, and serve without keeping count.",
    focus: [
      { icon: Barbell, title: "Strength", blurb: "Ground the body and the mind together. Steadiness is built, not wished for." },
      { icon: CalendarCheck, title: "Discipline", blurb: "Small vows kept daily. Quiet consistency is the real practice." },
      { icon: HandHeart, title: "Service", blurb: "Give without counting the return. Service turns your strength toward others." },
    ],
    practices: [
      { to: "mala", sub: "Chant the Hanuman name" },
      { to: "mandir", sub: "Daily darshan and offering" },
    ],
  },
  {
    id: "krishna",
    name: "Krishna Path",
    art: "/spot/deity-krishna.webp",
    tint: "#E8F3F5",
    essence: "Meet life with wisdom and delight. Love fully, yet stay unshaken.",
    intro:
      "The playful teacher of the Gita. Walk with Kanha to grow in understanding, love wholeheartedly, and let devotion stay light and joyful.",
    focus: [
      { icon: BookOpen, title: "Wisdom", blurb: "Read a little, reflect more, and let understanding ripen into steady action." },
      { icon: Heart, title: "Relationships", blurb: "Love wholeheartedly, and yet without clinging to how it turns out." },
      { icon: MusicNotes, title: "Joy", blurb: "Make room for music, play and gratitude. Devotion is allowed to be light." },
    ],
    practices: [
      { to: "sandesh", sub: "A verse and message each morning" },
      { to: "mala", sub: "The Hare Krishna mantra" },
    ],
  },
  {
    id: "gita",
    name: "Gita Path",
    art: "/guides/gita-pair.webp",
    pair: true,
    tint: "#F7F1E4",
    essence: "Act with clarity. Master yourself before you set out to lead others.",
    intro:
      "Eighteen chapters of counsel on the battlefield of life. Walk the Gita to steady the senses, do your duty well, and act for the deed, not its fruit.",
    focus: [
      { icon: Compass, title: "Self-mastery", blurb: "Rule the senses before they rule you. The self is won by turning inward." },
      { icon: Flag, title: "Leadership", blurb: "Do your duty quietly and well. Example teaches more than any command." },
      { icon: Scales, title: "Right action", blurb: "Act because it is right, not for the reward, and steadiness follows." },
    ],
    practices: [
      { to: "sandesh", sub: "A verse to carry through the day" },
      { to: "mala", sub: "Steady the mind with chanting" },
    ],
  },
  {
    id: "devi",
    name: "Devi Path",
    art: "/spot/deity-durga.webp",
    tint: "#FBECF0",
    essence: "The Mother’s grace: compassion that protects and provides.",
    intro:
      "The living power of the divine feminine. Walk with the Mother to soften into compassion, open the hand in gratitude, and stand under Her protection.",
    focus: [
      { icon: HandHeart, title: "Compassion", blurb: "Meet yourself and others with a mother’s unhurried patience." },
      { icon: Plant, title: "Abundance", blurb: "Gratitude opens the hand, and what is shared comes back many times over." },
      { icon: ShieldCheck, title: "Protection", blurb: "Call on Her strength when afraid. Courage is grace made personal." },
    ],
    practices: [
      { to: "festivals", sub: "Observe Navratri and the Devi festivals" },
      { to: "mandir", sub: "Offer flowers to the Mother" },
    ],
  },
];

// The paths the seeker has begun, kept on the device so the state survives a
// reload and a trip into a practice screen.
const STORE_KEY = "divasya.paths.started";

function readStarted(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const v = JSON.parse(window.localStorage.getItem(STORE_KEY) || "{}") as unknown;
    return v && typeof v === "object" ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function PathsScreen() {
  const { back, go, haptic } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [started, setStarted] = useState<Record<string, boolean>>({});
  const oneRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setStarted(readStarted()); }, []);

  const begin = (id: string) => {
    haptic([14, 40, 14]);
    setStarted((prev) => {
      const next = { ...prev, [id]: true };
      try { window.localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* private mode: state stays for the session */ }
      return next;
    });
  };

  const open = PATHS.find((p) => p.id === openId) ?? null;

  useEffect(() => { oneRef.current?.scrollTo({ top: 0 }); }, [openId]);

  /* ------------------------------ ONE PATH ------------------------------ */
  if (open) {
    const on = !!started[open.id];
    return (
      <div className={s.screen}>
        <div ref={oneRef} className={cx(s.scroll, s.oneScroll)}>
          <div className={s.hero} style={{ "--tint": open.tint } as CSSProperties}>
            <button className={cx(s.ic, s.back)} aria-label="All paths" onClick={() => { haptic(8); setOpenId(null); }}>
              <CaretLeft size={20} weight="bold" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={cx(s.heroArt, open.pair && s.pair)} src={open.art} alt="" />
            <h1 className={s.heroName}>{open.name}</h1>
            <p className={s.heroText}>{open.intro}</p>
          </div>

          <h3 className={s.h}>What you will grow</h3>
          <div className={s.focus}>
            {open.focus.map((f) => {
              const I = f.icon;
              return (
                <div key={f.title} className={s.focusRow}>
                  <I size={26} />
                  <span>
                    <b>{f.title}</b>
                    <p>{f.blurb}</p>
                  </span>
                </div>
              );
            })}
          </div>

          <h3 className={s.h}>Practise it every day</h3>
          <div className={s.prac}>
            {open.practices.map((pr) => (
              <button key={pr.to} className={s.pracRow} onClick={() => { haptic(10); go(pr.to); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PRACTICE[pr.to].art} alt="" />
                <span className={s.pracText}>
                  <b>{PRACTICE[pr.to].label}</b>
                  <small>{pr.sub}</small>
                </span>
                <CaretRight size={16} weight="bold" />
              </button>
            ))}
          </div>
        </div>

        <div className={s.foot}>
          {on ? (
            <p className={s.started}>
              <CheckCircle size={22} weight="fill" />
              <span>
                <b>You are on the {open.name}</b>
                <small>Come back to its practices each day</small>
              </span>
            </p>
          ) : (
            <button className={s.cta} onClick={() => begin(open.id)}>Begin the {open.name}</button>
          )}
        </div>
      </div>
    );
  }

  /* -------------------------------- LIST -------------------------------- */
  return (
    <div className={s.screen}>
      <div className={s.head}>
        <button className={s.ic} aria-label="Back" onClick={back}>
          <CaretLeft size={20} weight="bold" />
        </button>
        <b>Divine Paths</b>
        <span className={s.ic} />
      </div>

      <div className={cx(s.scroll, s.listScroll)}>
        {PATHS.map((p) => (
          <button
            key={p.id}
            className={cx(s.card, p.pair && s.wide)}
            style={{ "--tint": p.tint } as CSSProperties}
            onClick={() => { haptic(8); setOpenId(p.id); }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.art} alt="" />
            <b className={s.cardName}>{p.name}</b>
            <p className={s.cardText}>{p.essence}</p>
            <span className={s.state}>
              {started[p.id] ? (
                <span className={s.on}><CheckCircle size={17} weight="fill" />You are on this path</span>
              ) : (
                <span>Not begun yet</span>
              )}
              <em className={s.open}>Open<ArrowRight size={15} weight="bold" /></em>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
