"use client";

// Translate one string inside React, for components that split their text
// into pieces the DOM translator cannot match as a whole (RevealText slides a
// title in word by word, so "Hindu Calendar" reaches the page as two nodes).
// Follows the same scope rule as components/i18n-dom.tsx: in Hindi only parts
// added in the Dec 2026 wave ([data-i18n-new]) are translated.
import { useEffect, useState, type RefObject } from "react";
import { useApp } from "@/components/app-context";
import { dictNow, loadDict } from "./load";
import { translateText, type CompiledDict } from "./translate";
import type { AppLang } from "./langs";

export function useTranslated(text: string, ref: RefObject<Element | null>): string {
  // outside the app's provider (no such use today) the text simply stays English
  let uiLang: AppLang = "en";
  try { uiLang = useApp().uiLang; } catch { /* no provider */ }
  const [dict, setDict] = useState<CompiledDict | undefined>(() => (uiLang === "en" ? undefined : dictNow(uiLang)));
  const [inScope, setInScope] = useState(uiLang !== "hi");

  useEffect(() => {
    if (uiLang === "en") { setDict(undefined); return; }
    let on = true;
    loadDict(uiLang).then((d) => { if (on) setDict(d ?? undefined); });
    return () => { on = false; };
  }, [uiLang]);

  useEffect(() => {
    setInScope(uiLang !== "hi" || !!ref.current?.closest("[data-i18n-new]"));
  }, [uiLang, ref]);

  if (!dict || !inScope) return text;
  return translateText(dict, text) ?? text;
}
