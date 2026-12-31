"use client";

// Translate one string inside React, for components that split their text
// into pieces the DOM translator cannot match as a whole (RevealText slides a
// title in word by word, so "Hindu Calendar" reaches the page as two nodes).
// Every language, Hindi included, translates the whole page (as i18n-dom does).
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

  useEffect(() => {
    if (uiLang === "en") { setDict(undefined); return; }
    let on = true;
    loadDict(uiLang).then((d) => { if (on) setDict(d ?? undefined); });
    return () => { on = false; };
  }, [uiLang]);

  void ref;
  // English shows the text as written at once; a dictionary already compiled
  // for the new language applies in this very render, not one effect later
  // (until a new one has loaded, the previous language stays, as on the page)
  const d = uiLang === "en" ? undefined : dictNow(uiLang) ?? dict;
  if (!d) return text;
  return translateText(d, text) ?? text;
}
