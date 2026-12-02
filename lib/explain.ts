// ============================================================================
//  DIVASYA · "Help me understand" (pure; shared by the API and the screens)
//
//  Request validation, the cache key for public.ai_explanations, and the
//  small text helpers every AI write-up goes through before it is stored or
//  shown. No Node imports: the hash uses Web Crypto, which Node and every
//  browser both have, so the client components can import this file too.
// ============================================================================

import { isAppLang, type AppLang } from "./i18n/langs";

export type ExplainKind = "kundli" | "panchang";
export const EXPLAIN_KINDS: ExplainKind[] = ["kundli", "panchang"];

/** The payload, as canonical JSON, must stay under this many bytes. */
export const MAX_PAYLOAD_BYTES = 8192;
/** The whole request body: the payload plus a little envelope. */
export const MAX_BODY_BYTES = MAX_PAYLOAD_BYTES + 1024;

// Only these top-level fields reach the prompt. Anything else (a name, a
// birth date, the live choghadiya that changes every few minutes) is dropped:
// it would leak personal data or split the cache for no gain.
const FIELDS: Record<ExplainKind, string[]> = {
  kundli: ["lagna", "moon", "nakshatra", "currentDasha", "yogas", "grahas", "approximate"],
  panchang: [
    "date", "place", "vaara", "tithi", "paksha", "nakshatra", "yoga", "karana", "masa",
    "sunrise", "sunset", "moonrise", "moonset", "rahuKaal", "vrat", "samvat",
  ],
};

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** JSON with object keys sorted at every depth; arrays keep their order. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined || typeof x === "function" ? "null" : canonicalJson(x))).join(",")}]`;
  if (isPlainObject(v)) {
    const keys = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== "function").sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** sha256 hex of kind, lang and the canonical payload, newline-separated. */
export async function explainCacheKey(kind: ExplainKind, lang: AppLang, payload: Record<string, unknown>): Promise<string> {
  const bytes = new TextEncoder().encode(`${kind}\n${lang}\n${canonicalJson(payload)}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The fields this kind explains, or null when none of them is present. */
export function pickPayload(kind: ExplainKind, payload: Record<string, unknown>): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  for (const k of FIELDS[kind]) if (payload[k] !== undefined && payload[k] !== null) out[k] = payload[k];
  return Object.keys(out).length ? out : null;
}

export type ExplainRequest =
  | { ok: true; kind: ExplainKind; lang: AppLang; payload: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

/** Validate a parsed POST body. `rawBytes` is the body's size before parsing. */
export function parseExplainRequest(body: unknown, rawBytes: number): ExplainRequest {
  if (rawBytes > MAX_BODY_BYTES) return { ok: false, status: 413, error: "request too large" };
  if (!isPlainObject(body)) return { ok: false, status: 400, error: "expected a JSON object" };
  const kind = body.kind;
  if (kind !== "kundli" && kind !== "panchang") return { ok: false, status: 400, error: "kind must be kundli or panchang" };
  const lang = body.lang ?? "en";
  if (!isAppLang(lang)) return { ok: false, status: 400, error: "unsupported lang" };
  if (!isPlainObject(body.payload)) return { ok: false, status: 400, error: "payload must be an object" };
  if (new TextEncoder().encode(canonicalJson(body.payload)).length >= MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: "payload too large" };
  }
  const payload = pickPayload(kind, body.payload);
  if (!payload) return { ok: false, status: 400, error: `payload has none of the ${kind} fields` };
  return { ok: true, kind, lang, payload };
}

// ---------------------------------------------------------------- AI text

/** Strip what the screens cannot show: code fences, # headings (kept as bold), bullets. */
export function cleanAiText(text: string): string {
  return text
    .replace(/^\s*```[^\n]*$/gm, "")
    .split("\n")
    .map((line) => {
      const h = line.match(/^\s*#{1,6}\s*(.+?)\s*$/);
      if (h) return `**${h[1].replace(/\*\*/g, "")}**`;
      return line.replace(/^\s*(?:[*•-])\s+/, "").replace(/\s+$/, "");
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface RichPart { text: string; bold: boolean }

/** Paragraphs (split on blank lines) of plain and **bold** runs, ready to render as elements. */
export function richParagraphs(text: string): RichPart[][] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.split("\n").map((l) => l.trim()).filter(Boolean).join(" "))
    .filter(Boolean)
    .map((p) => {
      const seg = p.split("**");
      // an odd marker has no partner: drop it rather than show stars
      if (seg.length % 2 === 0) seg.splice(seg.length - 2, 2, seg[seg.length - 2] + seg[seg.length - 1]);
      const parts: RichPart[] = [];
      seg.forEach((s, i) => {
        const t = s.replace(/\*/g, "");
        if (!t) return;
        const bold = i % 2 === 1;
        const last = parts[parts.length - 1];
        if (last && last.bold === bold) last.text += t;
        else parts.push({ text: t, bold });
      });
      return parts;
    })
    .filter((p) => p.length);
}

const SCRIPT: Record<AppLang, RegExp> = {
  en: /[A-Za-zÀ-ɏ]/u,
  hi: /[ऀ-ॿ]/u,
  mr: /[ऀ-ॿ]/u,
  bn: /[ঀ-৿]/u,
  ta: /[஀-௿]/u,
  te: /[ఀ-౿]/u,
  kn: /[ಀ-೿]/u,
};

/**
 * Good enough to store for everyone: at least `minWords` words, ending on a
 * full stop (a reply cut off by the token limit does not), and mostly in the
 * script that was asked for.
 */
export function aiTextOk(text: string, lang: AppLang, minWords: number): boolean {
  const t = text.trim();
  // control tokens the model sometimes leaks mid-reply (<bos>, <eos>, <start_of_turn>…)
  if (/<\/?[a-z_]{2,20}>/i.test(t)) return false;
  const words =t.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  if (words < minWords) return false;
  const tail = t.replace(/[\s*"'”’)\]]+$/u, "");
  if (!/[.!?।॥…]$/u.test(tail)) return false;
  const letters = t.match(/\p{L}/gu) ?? [];
  const inScript = letters.filter((c) => SCRIPT[lang].test(c)).length;
  return letters.length > 0 && inScript / letters.length >= (lang === "en" ? 0.9 : 0.6);
}
