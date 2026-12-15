"use client";

import { useEffect, useRef, useState } from "react";
import { CaretLeft, CheckCircle } from "@phosphor-icons/react";
import { RASHIS_SA, NAKSHATRAS } from "@/lib/astro/constants";
import { sunSign } from "@/lib/astro";
import { supabaseBrowser } from "@/lib/supabase";
import type { Profile } from "@/lib/types";
import s from "./account.module.css";

/** Plain page head: back, the title in the middle, an empty slot to balance it. */
export function AcHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className={s.head}>
      <button className={s.ic} onClick={onBack} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
      <h1 className={s.headTitle}>{title}</h1>
      <span className={s.ic} />
    </div>
  );
}

/** A dark pill at the foot of the screen that shows a line for two seconds. */
/** `lift` raises it above a sticky footer, in px over the usual place. */
export function useToast(lift = 0) {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = (t: string) => {
    setText(t);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setText(null), 2200);
  };
  const node = text ? (
    <div className={s.toast} role="status" style={lift ? { bottom: `calc(env(safe-area-inset-bottom, 0px) + ${110 + lift}px)` } : undefined}><CheckCircle size={18} weight="fill" />{text}</div>
  ) : null;
  return { show, node };
}

export async function authToken(): Promise<string | null> {
  try {
    const { data } = await supabaseBrowser().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

const RASHI_EN: Record<string, string> = {
  Mesha: "Aries", Vrishabha: "Taurus", Mithuna: "Gemini", Karka: "Cancer", Simha: "Leo", Kanya: "Virgo",
  Tula: "Libra", Vrishchika: "Scorpio", Dhanu: "Sagittarius", Makara: "Capricorn", Kumbha: "Aquarius", Meena: "Pisces",
};

/**
 * The profile's sign, whichever form it was stored in: the engine writes the
 * Sanskrit Moon sign ("Simha"); the fallback writes "Leo (Simha)" from the
 * birth date's Sun sign.
 */
export function signOf(p: Pick<Profile, "rashi" | "dob" | "nakshatra"> | null) {
  const raw = p?.rashi ?? "";
  let sa = RASHIS_SA.find((r) => raw.toLowerCase().includes(r.toLowerCase())) ?? null;
  if (!sa) {
    const en = Object.entries(RASHI_EN).find(([, e]) => raw.toLowerCase().includes(e.toLowerCase()));
    sa = en ? en[0] : null;
  }
  let moon = !!sa && !!p?.rashi;
  if (!sa && p?.dob) {
    const sun = sunSign(p.dob);
    sa = RASHIS_SA.find((r) => r === sun.indian) ?? null;
    moon = false;
  }
  // "Magha (pada 2)" -> "Magha"
  const nak = p?.nakshatra ?? "";
  const star = nak ? NAKSHATRAS.find((n) => nak.startsWith(n)) ?? nak.replace(/\s*\(.*\)\s*$/, "") : null;
  // the fallback text carries "(Simha)": a Sun sign, not the Moon's
  if (raw.includes("(")) moon = false;
  return {
    art: sa ? `/rashi/${sa.toLowerCase()}.webp` : null,
    en: sa ? RASHI_EN[sa] : null,
    moon,
    star,
  };
}

/** "Leo Moon sign, Magha birth star" */
export function signLine(p: Pick<Profile, "rashi" | "dob" | "nakshatra"> | null): string {
  const g = signOf(p);
  const parts: string[] = [];
  if (g.en) parts.push(`${g.en} ${g.moon ? "Moon" : "Sun"} sign`);
  if (g.star) parts.push(`${g.star} birth star`);
  return parts.join(", ");
}
