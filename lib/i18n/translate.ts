// ============================================================================
//  DIVASYA · Interface text translation (pure)
//
//  The dictionaries in lib/i18n/dict/<lang>.json map the app's English
//  interface text to each language. Keys are the English text with runs of
//  whitespace collapsed; text that comes from a template literal in the code
//  is keyed with numbered placeholders ("{0} days left"), and its translation
//  carries the same placeholders, in whatever order the language needs.
//
//  translateText() answers one question for one piece of visible text: what
//  should it read in this language — or null, meaning leave it exactly alone.
// ============================================================================

import { MONTHS, MONTHS_SHORT, WEEKDAYS, WEEKDAYS_SHORT } from "./vocab";

export type RawDict = Record<string, string>;

interface Pattern { re: RegExp; out: string; slots: number }
export interface CompiledDict { exact: Map<string, string>; patterns: Pattern[] }

export const normKey = (s: string): string => s.replace(/\s+/g, " ").trim();

/** The key for a template literal's static parts: ["", " days left"] → "{0} days left". */
export function templateKey(parts: string[]): string {
  return normKey(parts.map((p, i) => (i < parts.length - 1 ? `${p}{${i}}` : p)).join(""));
}

const PLACEHOLDER = /\{(\d+)\}/g;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function compileDict(raw: RawDict): CompiledDict {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!v) continue;
    const key = normKey(k);
    if (!/\{\d+\}/.test(key)) { exact.set(key, v); continue; }
    // a template with no words of its own ("{0} {1}") would match anything
    if (!/[A-Za-z]{2}/.test(key.replace(PLACEHOLDER, ""))) continue;
    // a placeholder matches any non-empty run; anchored so it must be the
    // whole text, which keeps a short template from eating longer sentences
    let slots = 0;
    const src = key.split(PLACEHOLDER).map((piece, i) => {
      if (i % 2 === 1) { slots++; return "(.+?)"; }
      return escapeRe(piece);
    }).join("");
    patterns.push({ re: new RegExp(`^${src}$`), out: v, slots });
  }
  // more literal text first: "Ends at {0}" before "{0} {1}"
  patterns.sort((a, b) => b.re.source.length - a.re.source.length);
  return { exact, patterns };
}

/**
 * A template's filled-in value, translated when it is itself a whole entry:
 * "{0} until {1}" with "Udveg" gives the language's own name for Udveg. Only
 * exact entries (and English dates) are used, never patterns, so there is no
 * recursion; values with no letters (times, numbers) or with no entry stay
 * exactly as they are.
 */
function translateSlot(d: CompiledDict, v: string): string {
  if (!/[A-Za-z]/.test(v)) return v;
  const k = normKey(v);
  return d.exact.get(k) ?? translateDate(d, k) ?? v;
}

// A date written out in English, as the engines, APIs and screens print it
// ("22 December 2026", "Tuesday, 22 December", "Tue, 22 Dec", "December 2026").
// Its month and weekday names are swapped through the dictionary one by one;
// the digits and the order stay as they are, which is also how the Indian
// languages write such a date.
const alt = (xs: string[]) => [...xs].sort((a, b) => b.length - a.length).join("|");
const WD = alt([...WEEKDAYS, ...WEEKDAYS_SHORT]);
const MO = alt([...MONTHS, ...MONTHS_SHORT]);
const DATE_RE = new RegExp(
  `^(?:(?:${WD}),? )?(?:\\d{1,2} (?:${MO})\\.?|(?:${MO})\\.? \\d{1,2})(?:,? \\d{4})?$|^(?:${MO}),? \\d{4}$`,
);

function translateDate(d: CompiledDict, key: string): string | null {
  if (!DATE_RE.test(key)) return null;
  let missing = false;
  const out = key.replace(/[A-Za-z]+/g, (w) => {
    const t = d.exact.get(w);
    if (t == null) missing = true;
    return t ?? w;
  });
  return missing ? null : out;
}

/** The translated text, keeping the original's leading/trailing spaces; null to leave it. */
export function translateText(d: CompiledDict, text: string): string | null {
  const key = normKey(text);
  if (!key || !/[A-Za-z]/.test(key)) return null;
  let out = d.exact.get(key);
  if (out == null) {
    for (const p of d.patterns) {
      const m = p.re.exec(key);
      if (!m) continue;
      out = p.out.replace(PLACEHOLDER, (_, n) => translateSlot(d, m[Number(n) + 1] ?? ""));
      break;
    }
  }
  if (out == null) out = translateDate(d, key) ?? undefined;
  if (out == null) return null;
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const trail = text.match(/\s*$/)?.[0] ?? "";
  return lead + out + trail;
}
