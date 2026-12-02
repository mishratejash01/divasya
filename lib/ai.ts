// ============================================================================
//  DIVASYA · Gemini text generation (server only)
//
//  One small helper for the Dec 2026 AI features (rashifal for every period,
//  "Help me understand"). Cost first: Flash-Lite answers by default, and the
//  full Flash model is only the fallback when Lite is unavailable. Thinking is
//  kept to the minimum — these are short, grounded write-ups, not reasoning.
//
//  Models: Google no longer serves the 2.5 models to newly created API keys
//  (404 "no longer available to new users", checked 2 Dec 2026), and the 3.x
//  models reject the 2.5-style `thinkingBudget: 0`. So the chain leads with
//  the always-current Flash-Lite alias, keeps 2.5 Flash-Lite for older keys,
//  and each model gets the thinking setting it accepts.
//  The existing chat and daily-horoscope routes keep their own model lists.
// ============================================================================

import type { AppLang } from "./i18n/langs";
import { langInfo } from "./i18n/langs";

type ModelSpec = { model: string; thinking: Record<string, unknown> };

export const COST_MODELS: readonly ModelSpec[] = [
  { model: "gemini-flash-lite-latest", thinking: { thinkingLevel: "minimal" } },
  // a second Flash-Lite generation with its own quota, for when the alias is throttled
  { model: "gemini-3.1-flash-lite", thinking: { thinkingLevel: "minimal" } },
  { model: "gemini-2.5-flash-lite", thinking: { thinkingBudget: 0 } },
  // the full Flash alias accepts "low" as its lowest thinking level, not "minimal"
  { model: "gemini-flash-latest", thinking: { thinkingLevel: "low" } },
];

export interface GenerateOptions {
  prompt: string;
  system?: string;
  maxOutputTokens?: number;
  temperature?: number;
  models?: readonly ModelSpec[];
  /** abort the whole attempt chain after this long */
  timeoutMs?: number;
}

/** Generate text, trying each model in turn. Null when no key or every model failed. */
export async function generateText(o: GenerateOptions): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const deadline = Date.now() + (o.timeoutMs ?? 25000);
  for (const { model, thinking } of o.models ?? COST_MODELS) {
    const left = deadline - Date.now();
    if (left <= 500) break;
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: AbortSignal.timeout(left),
          body: JSON.stringify({
            ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
            contents: [{ role: "user", parts: [{ text: o.prompt }] }],
            generationConfig: {
              maxOutputTokens: o.maxOutputTokens ?? 900,
              temperature: o.temperature ?? 0.7,
              thinkingConfig: thinking,
            },
          }),
        }
      );
      if (!r.ok) continue;
      const j = await r.json();
      const text = j?.candidates?.[0]?.content?.parts
        ?.map((x: { text?: string }) => x.text ?? "")
        .join("")
        .trim();
      if (text) return text;
    } catch {
      /* next model */
    }
  }
  return null;
}

/**
 * The reply-language rule for any of the seven app languages. Native script
 * always — never romanised, never Hinglish. Sanskrit terms may stay, explained.
 */
export function aiLanguageRule(l: AppLang): string {
  if (l === "en") {
    return "LANGUAGE: Write only in clear, simple English. Sanskrit terms (tithi, nakshatra, dasha) may appear in English letters, each explained in plain words.";
  }
  const info = langInfo(l);
  return `LANGUAGE: Write ONLY in ${info.english}, in the ${info.english} script (${info.native}). Never use English sentences, Roman letters for ${info.english} words, or a mix of languages. Sanskrit terms may appear, written in ${info.english} script and explained simply. Numbers may use digits.`;
}
