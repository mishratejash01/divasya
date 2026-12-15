// ============================================================================
//  DIVASYA · App languages
//
//  Seven interface languages. Two of them (English and Hindi) also have
//  hand-written content throughout the app — Gita, library, festivals, the
//  inline Hindi in many screens. The other five translate the interface's
//  fixed text (lib/i18n/dict/*.json, applied by components/i18n-dom.tsx) and
//  the AI replies, while long-form content shows in English.
//
//  So there are two notions, kept apart on purpose:
//    · AppLang   — what the person picked (one of seven)
//    · Lang      — the content language existing screens switch on ("en" | "hi")
// ============================================================================

export type AppLang = "en" | "hi" | "ta" | "te" | "kn" | "bn" | "mr";
export type ContentLang = "en" | "hi";

export interface LangInfo {
  code: AppLang;
  /** the language's own name, in its own script */
  native: string;
  /** English name, for prompts and accessibility */
  english: string;
  /** BCP-47 tag for <html lang>, Intl formatting and speech */
  bcp47: string;
}

export const LANGS: LangInfo[] = [
  { code: "en", native: "English", english: "English", bcp47: "en-IN" },
  { code: "hi", native: "हिंदी", english: "Hindi", bcp47: "hi-IN" },
  { code: "ta", native: "தமிழ்", english: "Tamil", bcp47: "ta-IN" },
  { code: "te", native: "తెలుగు", english: "Telugu", bcp47: "te-IN" },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", bcp47: "kn-IN" },
  { code: "bn", native: "বাংলা", english: "Bengali", bcp47: "bn-IN" },
  { code: "mr", native: "मराठी", english: "Marathi", bcp47: "mr-IN" },
];

export const APP_LANGS: AppLang[] = LANGS.map((l) => l.code);

export function isAppLang(v: unknown): v is AppLang {
  return typeof v === "string" && (APP_LANGS as string[]).includes(v);
}

/** The content language an existing screen should use for a chosen app language. */
export function contentLang(l: AppLang): ContentLang {
  return l === "hi" ? "hi" : "en";
}

export function langInfo(l: AppLang): LangInfo {
  return LANGS.find((x) => x.code === l) ?? LANGS[0];
}

/** Languages whose fixed interface text comes from a generated dictionary. */
export const DICT_LANGS: AppLang[] = ["hi", "ta", "te", "kn", "bn", "mr"];
