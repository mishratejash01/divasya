"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BellRinging, CaretLeft } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { bell } from "@/lib/sound";
import s from "./reminders.module.css";

/**
 * Temple Bell Reminders: the day as a line, a bell at each moment you choose.
 *
 * Choices (on/off and time) are kept on this device in localStorage.
 *
 * Each reminder that is on is scheduled with the phone as a daily repeating
 * notification (@capacitor/local-notifications), ringing the temple bell
 * (android/app/src/main/res/raw/bell.wav). In a web browser nothing is
 * scheduled; the choices are still kept.
 */
type Reminder = {
  id: string;
  /** Stable numeric id for the OS notification, once scheduling exists. */
  nid: number;
  title: string;
  subtitle: string;
  art: string;
  time: string;
  on: boolean;
};

const INITIAL: Reminder[] = [
  { id: "morning-aarti", nid: 1, title: "Morning Aarti", subtitle: "Begin the day at the deity's feet", art: "/mandir/aarti-thali.webp", time: "6:00 AM", on: true },
  { id: "daily-wisdom", nid: 2, title: "Daily Wisdom", subtitle: "A verse and its meaning for today", art: "/guides/sandesh.webp", time: "8:30 AM", on: true },
  { id: "midday-meditation", nid: 3, title: "Midday Meditation", subtitle: "A quiet pause to gather the mind", art: "/mandir/flowers/lotus.webp", time: "1:00 PM", on: false },
  { id: "jap-reminder", nid: 4, title: "Mala Jaap", subtitle: "Turn the mala, take the name", art: "/home/tools/mala-jaap.webp", time: "6:30 PM", on: true },
  { id: "evening-aarti", nid: 5, title: "Evening Aarti", subtitle: "Close the day with a lit diya", art: "/mandir/bell.webp", time: "7:00 PM", on: true },
];

const STORAGE_KEY = "divasya:reminders";
type Saved = Record<string, { time: string; on: boolean }>;

function load(): Reminder[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL;
    const saved = JSON.parse(raw) as Saved;
    return INITIAL.map((r) => {
      const v = saved?.[r.id];
      return v && typeof v.time === "string" && typeof v.on === "boolean" ? { ...r, time: v.time, on: v.on } : r;
    });
  } catch {
    return INITIAL;
  }
}

function persist(items: Reminder[]) {
  try {
    const out: Saved = {};
    items.forEach((r) => { out[r.id] = { time: r.time, on: r.on }; });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
  } catch { /* storage blocked: choices last for this visit only */ }
  void scheduleReminders(items);
}

/** Hand the reminders that are on to the phone, each as a daily bell. */
async function scheduleReminders(items: Reminder[]) {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: items.map((r) => ({ id: r.nid })) });
    const on = items.filter((r) => r.on);
    if (!on.length) return;
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") {
      const asked = await LocalNotifications.requestPermissions();
      if (asked.display !== "granted") return;
    }
    if (Capacitor.getPlatform() === "android") {
      await LocalNotifications.createChannel({
        id: "temple-bell", name: "Temple bell reminders", importance: 4, sound: "bell.wav", vibration: true,
      }).catch(() => {});
    }
    await LocalNotifications.schedule({
      notifications: on.map((r) => {
        const [hi, mi, half] = parseTime(r.time);
        const hour12 = Number(HOURS[hi]) % 12;
        return {
          id: r.nid,
          title: r.title,
          body: r.subtitle,
          channelId: "temple-bell",
          sound: "bell.wav",
          schedule: { on: { hour: hour12 + (half ? 12 : 0), minute: Number(MINUTES[mi]) }, allowWhileIdle: true },
        };
      }),
    });
  } catch {
    /* scheduling failed (permission or plugin): the saved choices still stand */
  }
}

const HOURS = Array.from({ length: 12 }, (_, k) => String(k + 1));
const MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];
const HALVES = ["AM", "PM"];
const ROW = 44;

function parseTime(t: string): [number, number, number] {
  const [hm, ap] = t.split(" ");
  const [h, m] = hm.split(":").map(Number);
  return [
    Math.max(0, HOURS.indexOf(String(h))),
    Math.min(MINUTES.length - 1, Math.max(0, Math.round((m || 0) / 5))),
    ap === "PM" ? 1 : 0,
  ];
}

/** One column of the wheel. Scroll snaps a row into the band; tap jumps to it. */
function WheelCol({ items, start, onPick, label }: { items: string[]; start: number; onPick: (i: number) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cur = useRef(start);
  const raf = useRef(0);

  const paint = () => {
    const el = ref.current;
    if (!el) return;
    const pos = el.scrollTop / ROW;
    el.querySelectorAll<HTMLElement>("[data-cell]").forEach((c, j) => {
      const d = Math.abs(j - pos);
      c.style.opacity = String(Math.max(0.18, 1 - d * 0.34));
      c.style.transform = `scale(${1 - Math.min(d, 2) * 0.1})`;
    });
    const k = Math.round(pos);
    if (k !== cur.current && k >= 0 && k < items.length) {
      cur.current = k;
      onPick(k);
    }
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = start * ROW;
    paint();
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      className={s.col}
      aria-label={label}
      onScroll={() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(paint); }}
    >
      <div className={s.pad} />
      {items.map((v, j) => (
        <button
          key={v}
          data-cell
          className={s.cell}
          onClick={() => ref.current?.scrollTo({ top: j * ROW, behavior: "smooth" })}
        >
          {v}
        </button>
      ))}
      <div className={s.pad} />
    </div>
  );
}

export function RemindersScreen() {
  const { back, haptic } = useApp();
  const [items, setItems] = useState<Reminder[]>(INITIAL);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pick, setPick] = useState<[number, number, number]>([0, 0, 0]);
  const bellImg = useRef<HTMLImageElement>(null);

  useEffect(() => { setItems(load()); setHydrated(true); }, []);

  const update = (next: Reminder[]) => {
    setItems(next);
    if (hydrated) persist(next);
  };

  const hear = () => {
    bell(700, 1.4, 0.2);
    haptic([10, 30, 10]);
    const b = bellImg.current;
    if (!b) return;
    b.classList.remove(s.ring);
    void b.offsetWidth;
    b.classList.add(s.ring);
  };

  const toggle = (id: string) => {
    haptic(8);
    const next = items.map((r) => (r.id === id ? { ...r, on: !r.on } : r));
    if (next.find((r) => r.id === id)?.on) bell(700, 1.4, 0.2);
    update(next);
  };

  const openTime = (r: Reminder) => {
    haptic(6);
    setPick(parseTime(r.time));
    setEditing(r);
    setSheetOpen(true);
  };

  const picked = `${HOURS[pick[0]]}:${MINUTES[pick[1]]} ${HALVES[pick[2]]}`;
  const setCol = (c: 0 | 1 | 2) => (i: number) => {
    haptic(4);
    setPick((p) => { const n = [...p] as [number, number, number]; n[c] = i; return n; });
  };

  const save = () => {
    if (!editing) return;
    haptic([10, 30, 10]);
    bell(700, 1.4, 0.2);
    update(items.map((r) => (r.id === editing.id ? { ...r, time: picked, on: true } : r)));
    setSheetOpen(false);
  };

  return (
    <div className={s.root}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <h1 className={s.headTitle}>Reminders</h1>
        <span className={s.ic} />
      </div>

      <div className={s.body}>
        <div className={s.hero}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={bellImg} className={s.bell} src="/spot/reminders.webp" alt="" />
          <div>
            <p className={s.heroText}>A soft temple bell, at the moments you choose.</p>
            <button className={s.hear} onClick={hear}>
              <BellRinging size={18} weight="fill" />
              Hear the bell
            </button>
          </div>
        </div>

        <h3 className={s.h}>Your day</h3>
        <div className={s.day}>
          {items.map((r) => {
            const [hm, ap] = r.time.split(" ");
            return (
              <div key={r.id} className={cx(s.row, r.on ? s.on : s.off)}>
                <button className={s.time} onClick={() => openTime(r)} aria-label={`${r.title}, ${r.time}. Change time`}>
                  <b>{hm}</b>
                  <small>{ap}</small>
                </button>
                <span className={s.dot} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={s.rowArt} src={r.art} alt="" />
                <span className={s.txt}>
                  <b>{r.title}</b>
                  <small>{r.subtitle}</small>
                </span>
                <button
                  className={cx(s.sw, r.on && s.swOn)}
                  role="switch"
                  aria-checked={r.on}
                  aria-label={r.title}
                  onClick={() => toggle(r.id)}
                >
                  <i />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        className={s.sheetBox}
        style={{ "--sheet-bg": "#FFFBF5", "--sheet-grab": "#EEDFC9", "--sheet-scrim": "rgba(30,18,8,.42)" } as CSSProperties}
      >
        {editing && (
          <>
            <div className={s.who}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={editing.art} alt="" />
              <span><b>{editing.title}</b><small>{editing.subtitle}</small></span>
            </div>
            <p className={s.big}>{HOURS[pick[0]]}:{MINUTES[pick[1]]}<small>{HALVES[pick[2]]}</small></p>
            <div className={s.wheel}>
              <i className={s.band} />
              <WheelCol key={`h-${editing.id}`} items={HOURS} start={pick[0]} onPick={setCol(0)} label="Hour" />
              <span className={s.colon}>:</span>
              <WheelCol key={`m-${editing.id}`} items={MINUTES} start={pick[1]} onPick={setCol(1)} label="Minute" />
              <WheelCol key={`a-${editing.id}`} items={HALVES} start={pick[2]} onPick={setCol(2)} label="Morning or evening" />
            </div>
            <button className={s.save} onClick={save}>Ring at {picked}</button>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
