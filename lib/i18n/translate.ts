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

/** The translated text, keeping the original's leading/trailing spaces; null to leave it. */
export function translateText(d: CompiledDict, text: string): string | null {
  const key = normKey(text);
  if (!key || !/[A-Za-z]/.test(key)) return null;
  let out = d.exact.get(key);
  if (out == null) {
    for (const p of d.patterns) {
      const m = p.re.exec(key);
      if (!m) continue;
      out = p.out.replace(PLACEHOLDER, (_, n) => m[Number(n) + 1] ?? "");
      break;
    }
  }
  if (out == null) return null;
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const trail = text.match(/\s*$/)?.[0] ?? "";
  return lead + out + trail;
}
