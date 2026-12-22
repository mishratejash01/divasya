"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CaretLeft, CheckCircle } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { serif } from "../fonts/serif";
import s from "./journal.module.css";

/**
 * Soul Journal: one quiet page at a time. Warm and lit by the sunrise in the
 * morning, cool under the moon in the evening. Pages are kept only on this
 * device (localStorage), newest first; tap a past page to read all of it.
 */
type Entry = { id: string; date: string; prompt: string; text: string };

const STORAGE_KEY = "divasya:journal";

// Evening prompts cycle so the page never asks the same thing two nights running.
const EVENING_PROMPTS = [
  "What did you learn today?",
  "What challenge did you overcome?",
  "What blessing did you receive?",
];
const MORNING_PROMPT = "What intention are you setting today?";

function pickPrompt(now: Date): { prompt: string; morning: boolean } {
  // morning until noon, evening from noon on
  const morning = now.getHours() < 12;
  if (morning) return { prompt: MORNING_PROMPT, morning: true };
  // Cycle the evening prompts by day-of-month so it feels gently rotating.
  return { prompt: EVENING_PROMPTS[now.getDate() % EVENING_PROMPTS.length], morning: false };
}

function loadEntries(): Entry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is Entry =>
        e && typeof e.id === "string" && typeof e.text === "string" && typeof e.prompt === "string"
    );
  } catch {
    return [];
  }
}

function saveEntries(entries: Entry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* storage full or blocked: the page simply won't persist */
  }
}

// "Tuesday, 15 December"
function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  } catch {
    return "";
  }
}

export function JournalScreen() {
  const { back, haptic } = useApp();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [text, setText] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  // Derive the prompt once per mount: a browser component, so new Date() is fine.
  const { prompt, morning } = useMemo(() => pickPrompt(new Date()), []);

  // Hydrate after mount so first render matches the server (empty), then fill in.
  useEffect(() => {
    setEntries(loadEntries());
    setHydrated(true);
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  // the writing area grows with what is written
  useEffect(() => {
    const ta = area.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.max(150, ta.scrollHeight)}px`;
  }, [text]);

  function keep() {
    const trimmed = text.trim();
    if (!trimmed) return;
    const entry: Entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toISOString(),
      prompt,
      text: trimmed,
    };
    const next = [entry, ...entries];
    setEntries(next);
    saveEntries(next);
    setText("");
    setOpenId(null);
    setNewId(entry.id);
    haptic([10, 30, 10]);
    setToast(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(false), 2000);
  }

  return (
    <div className={cx(s.root, serif.variable, morning ? s.am : s.pm)}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <h1 className={s.headTitle}>Soul Journal</h1>
        <span className={s.ic} />
      </div>

      <div className={s.body}>
        <section className={s.today}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.art} src={morning ? "/home/ticker/sunrise.webp" : "/cosmic/moon-full.webp"} alt="" />
          <p className={s.when}>{morning ? "This morning" : "This evening"}</p>
          <h2 className={cx(s.prompt, s.serif)}>{prompt}</h2>
          <textarea
            ref={area}
            className={cx(s.text, s.serif)}
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write from the heart"
            aria-label={prompt}
          />
          <button className={s.keep} onClick={keep} disabled={!text.trim()}>Keep this page</button>
        </section>

        {hydrated && entries.length > 0 && (
          <>
            <h3 className={s.h}>Your pages</h3>
            <div className={s.pages}>
              {entries.map((e) => (
                <button
                  key={e.id}
                  className={cx(s.page, openId === e.id && s.open, newId === e.id && s.new)}
                  onClick={() => { haptic(6); setOpenId((o) => (o === e.id ? null : e.id)); }}
                  aria-expanded={openId === e.id}
                >
                  <span className={s.pd}>{formatDate(e.date)}</span>
                  <span className={s.pp}>{e.prompt}</span>
                  <span className={cx(s.pt, s.serif)}>{e.text}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {toast && (
        <div className={s.toast} role="status">
          <CheckCircle size={18} weight="fill" />
          Kept in your journal
        </div>
      )}
    </div>
  );
}
