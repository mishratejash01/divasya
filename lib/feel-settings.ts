// The Sound, Vibration and Spoken payment confirmation switches (Account,
// Settings). Kept in localStorage; read by lib/haptics (every haptic in the
// app), lib/sound (the temple sounds) and lib/feel.
import { useSyncExternalStore } from "react";
import { DEFAULT_FEEL_SETTINGS, FEEL_SETTINGS_KEY, parseFeelSettings, type FeelSettings } from "./feel-core";

let cache: FeelSettings | null = null;
const subs = new Set<() => void>();

export function feelSettings(): FeelSettings {
  if (cache) return cache;
  if (typeof window === "undefined") return DEFAULT_FEEL_SETTINGS;
  let raw: string | null = null;
  try { raw = localStorage.getItem(FEEL_SETTINGS_KEY); } catch { /* storage off */ }
  cache = parseFeelSettings(raw);
  return cache;
}

export function setFeelSetting<K extends keyof FeelSettings>(key: K, value: FeelSettings[K]) {
  cache = { ...feelSettings(), [key]: value };
  try { localStorage.setItem(FEEL_SETTINGS_KEY, JSON.stringify(cache)); } catch { /* storage off */ }
  subs.forEach((f) => f());
}

function subscribe(f: () => void) {
  subs.add(f);
  // another tab changed them
  const onStorage = (e: StorageEvent) => { if (e.key === FEEL_SETTINGS_KEY) { cache = null; f(); } };
  window.addEventListener("storage", onStorage);
  return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
}

export function useFeelSettings(): FeelSettings {
  return useSyncExternalStore(subscribe, feelSettings, () => DEFAULT_FEEL_SETTINGS);
}

/** Never make a sound while the app is in the background. */
export const pageVisible = () => typeof document === "undefined" || document.visibilityState !== "hidden";

export const soundAllowed = () => feelSettings().sound && pageVisible();
