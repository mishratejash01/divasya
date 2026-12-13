#!/usr/bin/env node
// ============================================================================
//  Fills lib/i18n/dict/<lang>.json for every key in lib/i18n/source.json and
//  source-db.json that a dictionary is missing, using Gemini, and drops keys
//  the code no longer has. Existing translations are kept as they are, so a
//  hand-corrected entry is never overwritten.
//
//    GEMINI_API_KEY=… node scripts/i18n-translate.mjs [ta te kn bn mr hi] [--limit N]
//
//  Every answer is checked before it is written: one translation per key, the
//  same {0}/{1} placeholders, non-empty, and in the target script. Anything
//  that fails is retried, then left out (the interface shows English there)
//  and listed at the end.
// ============================================================================
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) { console.error("GEMINI_API_KEY is required"); process.exit(2); }

const LANGS = {
  hi: { name: "Hindi", native: "हिंदी", script: /[ऀ-ॿ]/, notes: "Use simple everyday Hindi in Devanagari, the register of a good devotional app (not heavy Sanskritised Hindi, not Hinglish)." },
  ta: { name: "Tamil", native: "தமிழ்", script: /[஀-௿]/, notes: "Use Tamil script. Use the forms Tamil devotees know (e.g. ராகு காலம், பஞ்சாங்கம், ஏகாதசி, நட்சத்திரம், திதி). Tamil month names in Tamil." },
  te: { name: "Telugu", native: "తెలుగు", script: /[ఀ-౿]/, notes: "Use Telugu script, the forms Telugu devotees know (e.g. రాహు కాలం, పంచాంగం, ఏకాదశి, నక్షత్రం, తిథి)." },
  kn: { name: "Kannada", native: "ಕನ್ನಡ", script: /[ಀ-೿]/, notes: "Use Kannada script, the forms Kannada devotees know (e.g. ರಾಹು ಕಾಲ, ಪಂಚಾಂಗ, ಏಕಾದಶಿ, ನಕ್ಷತ್ರ, ತಿಥಿ)." },
  bn: { name: "Bengali", native: "বাংলা", script: /[ঀ-৿]/, notes: "Use Bengali script, the forms Bengali devotees know (e.g. রাহু কাল, পঞ্জিকা, একাদশী, নক্ষত্র, তিথি)." },
  mr: { name: "Marathi", native: "मराठी", script: /[ऀ-ॿ]/, notes: "Use Marathi in Devanagari with Marathi vocabulary and grammar, never Hindi (e.g. पंचांग, राहू काळ, एकादशी, नक्षत्र, तिथी)." },
};

const args = process.argv.slice(2);
const limitIdx = args.indexOf("--limit");
const LIMIT = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity;
const chosen = args.filter((a, i) => LANGS[a] && args[i - 1] !== "--limit");
const targets = chosen.length ? chosen : Object.keys(LANGS);

const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const source = [...new Set([...load("lib/i18n/source.json").keys, ...load("lib/i18n/source-db.json").keys])].sort();
let ctx = {};
try { ctx = JSON.parse(fs.readFileSync(process.env.I18N_CONTEXT_OUT || "/tmp/divasya-i18n-context.json", "utf8")); } catch {}

const placeholders = (s) => (s.match(/\{\d+\}/g) || []).sort().join(",");

function system(l) {
  const L = LANGS[l];
  return [
    `You translate the interface of Divasya, an Indian Hindu devotional and Vedic astrology app (panchang, kundli, rashifal, mantra japa, temples, puja, Bhagavad Gita, Vastu, a small store), into ${L.name} (${L.native}).`,
    "Rules:",
    `- Natural, warm, respectful ${L.name} as a well-made ${L.name} app would say it. Interface labels stay short; sentences read naturally.`,
    `- ${L.notes}`,
    `- Hindu and jyotish terms (tithi, nakshatra, yoga, karana, Rahu Kaal, choghadiya, muhurta, kundli, dasha, puja, aarti, prasad, japa, mala, vrat, Ekadashi…) are written in the form ${L.name} speakers use, in ${L.name} script — not explained, not literally translated.`,
    `- Names of deities, people, places, temples, rashis, nakshatras, yogas, karanas, months and festivals: write them in ${L.name} script in their usual ${L.name} form.`,
    "- Keep exactly: placeholders like {0} and {1} (each one once, you may move them), digits, times like 6:30 AM, ₹ amounts, emoji, symbols (· — … → ✦ ℞ ° %), and the brand name Divasya (in Latin letters).",
    "- Abbreviations and codes (D1, D9, H10, SAV, AK, AmK, PiK, BAV, IST, PDF, AI, OTP, UPI) stay unchanged.",
    "- A string that is only a code or abbreviation is returned unchanged.",
    "- Never add quotes, notes or explanations. Never leave English words in a sentence unless they are names kept above.",
    'Input: a JSON array of {"i": number, "text": string, "where": string} — "where" names the app screen the text is on, for context. Output: a JSON object mapping each "i" (as a string) to its translation, for every item.',
  ].join("\n");
}

const stats = {};

async function callGemini(l, items) {
  const body = {
    systemInstruction: { parts: [{ text: system(l) }] },
    contents: [{ role: "user", parts: [{ text: JSON.stringify(items) }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 16000, responseMimeType: "application/json" },
  };
  // each model with the lowest thinking level it accepts (checked 2 Dec 2026;
  // the 2.5 models are no longer served to new API keys)
  // I18N_MODELS="model:level,model:level" overrides the chain (e.g. when one model's daily quota is spent)
  const MODELS = process.env.I18N_MODELS
    ? process.env.I18N_MODELS.split(",").map((x) => x.split(":"))
    : [["gemini-3.5-flash", "minimal"], ["gemini-flash-latest", "low"], ["gemini-flash-lite-latest", "minimal"]];
  for (const [model, level] of MODELS) {
    body.generationConfig.thinkingConfig = { thinkingLevel: level };
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(120000),
        });
        if (r.status === 429 || r.status >= 500) { stats[r.status] = (stats[r.status] ?? 0) + 1; await new Promise((s) => setTimeout(s, 10000 * (attempt + 1))); continue; }   // quota: wait it out
        if (!r.ok) { stats[r.status] = (stats[r.status] ?? 0) + 1; break; }
        const j = await r.json();
        const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        return JSON.parse(text);
      } catch { await new Promise((s) => setTimeout(s, 2000)); }
    }
  }
  return null;
}

/** One or two capitalised words, no sentence: a name or brand that may stay in Latin letters. */
export function keepAsIs(src) {
  const w = src.trim().split(/\s+/);
  return w.length <= 2 && w.every((x) => /^[A-Z][A-Za-z.\-]*$/.test(x));
}

function valid(l, src, tr) {
  if (typeof tr !== "string" || !tr.trim()) return false;
  if (placeholders(src) !== placeholders(tr)) return false;
  const letters = src.replace(/\{\d+\}/g, "").replace(/Divasya/g, "");
  // a real phrase must come back in the target script; codes and brand-like
  // names of one or two capitalised words ("Google", "Divasya") may stay as they are
  if (/[a-z]{3}/.test(letters) && !LANGS[l].script.test(tr) && !(tr.trim() === src.trim() && keepAsIs(src))) return false;
  return true;
}

async function translateLang(l) {
  const file = path.join(ROOT, `lib/i18n/dict/${l}.json`);
  const existing = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const keep = Object.fromEntries(Object.entries(existing).filter(([k]) => source.includes(k)));
  const missing = source.filter((k) => !(k in keep)).slice(0, LIMIT);
  console.log(`${l}: ${Object.keys(keep).length} kept, ${missing.length} to translate`);
  const failed = [];
  const BATCH = 60, PAR = Number(process.env.I18N_PAR || 6);
  const save = () => fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.keys(keep).sort().map((k) => [k, keep[k]])), null, 1) + "\n");
  const batches = [];
  for (let i = 0; i < missing.length; i += BATCH) batches.push(missing.slice(i, i + BATCH));
  let done = 0;
  const run = async (batch) => {
    let todo = batch;
    for (let round = 0; round < 3 && todo.length; round++) {
      const items = todo.map((text, i) => ({ i, text, where: (ctx[text] || []).slice(0, 3).join(", ") || "app" }));
      const out = await callGemini(l, items);
      const next = [];
      todo.forEach((src, i) => {
        const tr = out?.[String(i)];
        if (valid(l, src, tr)) keep[src] = tr.trim(); else next.push(src);
      });
      todo = next;
    }
    failed.push(...todo);
    done += batch.length;
    save();   // progress survives an interrupted run
    process.stdout.write(`\r${l}: ${done}/${missing.length}   `);
  };
  for (let i = 0; i < batches.length; i += PAR) await Promise.all(batches.slice(i, i + PAR).map(run));
  const sorted = Object.fromEntries(Object.keys(keep).sort().map((k) => [k, keep[k]]));
  fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + "\n");
  console.log(`\n${l}: ${Object.keys(sorted).length}/${source.length} keys, ${failed.length} left in English; HTTP retries ${JSON.stringify(stats)}`);
  if (failed.length) console.log(`${l} untranslated: ${JSON.stringify(failed.slice(0, 40))}`);
  return failed.length;
}

let totalFailed = 0;
for (const l of targets) totalFailed += await translateLang(l);
process.exit(totalFailed > 0 ? 3 : 0);
