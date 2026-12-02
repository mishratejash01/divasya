"use client";

// Loads (once) and compiles the interface dictionary for a language. Each
// language is its own chunk, fetched only when that language is picked.
import { compileDict, type CompiledDict, type RawDict } from "./translate";
import type { AppLang } from "./langs";

const LOADERS: Partial<Record<AppLang, () => Promise<{ default: RawDict }>>> = {
  hi: () => import("./dict/hi.json"),
  ta: () => import("./dict/ta.json"),
  te: () => import("./dict/te.json"),
  kn: () => import("./dict/kn.json"),
  bn: () => import("./dict/bn.json"),
  mr: () => import("./dict/mr.json"),
};

const compiled = new Map<AppLang, CompiledDict>();

/** The compiled dictionary if already loaded (sync), else undefined. */
export function dictNow(l: AppLang): CompiledDict | undefined {
  return compiled.get(l);
}

/** Null for English (nothing to translate) or when the dictionary fails to load. */
export async function loadDict(l: AppLang): Promise<CompiledDict | null> {
  const ready = compiled.get(l);
  if (ready) return ready;
  const load = LOADERS[l];
  if (!load) return null;
  try {
    const d = compileDict((await load()).default);
    compiled.set(l, d);
    return d;
  } catch {
    return null;
  }
}
