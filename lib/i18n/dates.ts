// ============================================================================
//  DIVASYA · Dates in the interface language
//
//  formatDate() is toLocaleDateString() for the language the person picked:
//  English keeps the exact locale the screen used before (en-IN by default),
//  so its output is unchanged; every other language uses its own Intl locale
//  (hi-IN, mr-IN, ta-IN, te-IN, kn-IN, bn-IN) with Western digits, matching
//  the times and numbers around it and the interface dictionaries.
//
//  Dates that are still printed in English (by the server, or by a screen not
//  using this) are caught by lib/i18n/translate.ts, which swaps their month and
//  weekday names through the dictionary.
// ============================================================================

import { langInfo, type AppLang } from "./langs";

/** The Intl locale for dates in this language; null for English (the caller's own). */
export function dateLocale(l: AppLang): string | null {
  return l === "en" ? null : `${langInfo(l).bcp47}-u-nu-latn`;
}

export function formatDate(
  d: Date, opts: Intl.DateTimeFormatOptions, l: AppLang, enLocale = "en-IN",
): string {
  const loc = dateLocale(l);
  try {
    return d.toLocaleDateString(loc ?? enLocale, opts);
  } catch {
    return d.toLocaleDateString(enLocale, opts);
  }
}
