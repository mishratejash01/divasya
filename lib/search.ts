// ============================================================================
//  DIVASYA · Feature search (pure)
//
//  Home's search box finds a feature by its name, a word people use for it
//  ("horoscope", "marriage", "japa"), or its name in the person's language.
//  Every word typed must match somewhere; matches in the name count most.
// ============================================================================

export interface FeatureDoc {
  id: string;
  label: string;
  hint: string;
  group: string;
  keywords?: string[];
  /** the label and hint as shown in the person's language, when not English */
  alt?: string[];
}

/** Lower-case, collapse spaces, drop Latin accents (Indic vowel signs are kept). */
export function foldText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const wordPrefix = (field: string, term: string) => field.startsWith(term) || field.includes(` ${term}`);

function termScore(d: FeatureDoc, term: string): number {
  const label = foldText(d.label);
  let best = 0;
  if (wordPrefix(label, term)) best = Math.max(best, 100);
  else if (label.includes(term)) best = Math.max(best, 60);
  for (const a of d.alt ?? []) {
    const f = foldText(a);
    if (wordPrefix(f, term)) best = Math.max(best, 90);
    else if (f.includes(term)) best = Math.max(best, 55);
  }
  for (const k of d.keywords ?? []) {
    const f = foldText(k);
    if (f === term) best = Math.max(best, 70);
    else if (wordPrefix(f, term)) best = Math.max(best, 50);
    else if (f.includes(term)) best = Math.max(best, 35);
  }
  if (foldText(d.hint).includes(term)) best = Math.max(best, 20);
  if (foldText(d.group).includes(term)) best = Math.max(best, 10);
  return best;
}

export function searchFeatures<T extends FeatureDoc>(docs: T[], query: string): T[] {
  const terms = foldText(query).split(" ").filter(Boolean);
  if (!terms.length) return [];
  const scored: { d: T; s: number; i: number }[] = [];
  docs.forEach((d, i) => {
    let total = 0;
    for (const t of terms) {
      const s = termScore(d, t);
      if (!s) return;          // every word must match
      total += s;
    }
    scored.push({ d, s: total, i });
  });
  return scored.sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.d);
}
