// ============================================================================
//  DIVASYA · Complete Kundli report — narrative QA (pure)
//  Two passes over every unit the writer returns:
//   1. sanitizeNarrative fixes what can be fixed mechanically: the house
//      vocabulary (Ascendant, Moon sign, planet period), spelled-out division
//      names, no abbreviations, no "·", no markdown emphasis.
//   2. qaNarrative rejects what cannot: anything the engine does not
//      calculate (other yogas and doshas, numerology, a life map, features
//      "to come"), guarantees about health or money, and any style term that
//      survived the first pass. A rejected unit is written again.
// ============================================================================

import { VARGA_NAME } from "./format";

interface Rule { re: RegExp; why: string }

/** Style: words the report never uses in English text. */
const STYLE: Rule[] = [
  { re: /\blagna\w*/i, why: "Lagna" },
  { re: /\bras(h)?is?\b/i, why: "Rashi" },
  { re: /\w*grahas?\b/i, why: "Graha" },
  { re: /\w*dashas?\b/i, why: "Dasha" },
  { re: /·/, why: "middle dot" },
  { re: /\b(Su|Mo|Ma|Ju|Ve|Sa|Ra|Ke)\b/, why: "planet abbreviation" },
  { re: /\bD-?\d{1,2}\b/, why: "division abbreviation" },
  { re: /\b(AK|AmK|BK|MK|PK|GK|DK|PiK)\b/, why: "karaka abbreviation" },
  { re: /\b(e\.g|i\.e|etc|approx|vs)\.?(?=[\s,;:)]|$)/i, why: "abbreviation" },
  { re: /\*\*|__/, why: "markdown" },
];

/** Content: what the engine does not calculate, and promises we never make. */
const CONTENT: Rule[] = [
  { re: /numerolog\w*|lucky (number|colou?r|day)s?|life path number|name number/i, why: "numerology" },
  { re: /life map|(30|thirty)[ -]year (map|plan|forecast)/i, why: "life map" },
  { re: /(more|other|additional) (doshas?|yogas?)[^.]{0,40}(to come|coming|later|soon|future (update|version|edition))/i, why: "features to come" },
  { re: /coming soon|in a future (update|version|edition)/i, why: "features to come" },
  { re: /neecha ?bhanga|viparit\w* raja|dhana yoga|lakshmi yoga|saraswati yoga|parivartana|adhi yoga|amala yoga|vasumati|shubha kartari|papa kartari|kahala yoga|chamara yoga/i, why: "yoga the engine does not check" },
  { re: /pit(r|ru|ra) dosha|guru chand(a)?l|shrapit|grahan dosha|nadi dosha|angarak|vish yoga|kalatra dosha|kaal amrit/i, why: "dosha the engine does not check" },
  { re: /\bguarantee\w*|\bcure[sd]?\b|\bwill definitely\b|\b100 ?(%|percent)/i, why: "guarantee" },
  { re: /\b(buy|sell) (shares|stocks|gold|property) (now|in)\b|\binvest in\b/i, why: "financial advice" },
];

/** Planet abbreviations as standalone words, mapped back to names (only where they are unambiguous). */
const ABBR: Record<string, string> = { Su: "Sun", Mo: "Moon", Ju: "Jupiter", Ve: "Venus", Sa: "Saturn", Ra: "Rahu", Ke: "Ketu", Ma: "Mars" };
const KARAKA: Record<string, string> = {
  AK: "soul planet", AmK: "career guide planet", BK: "siblings planet", MK: "mother planet",
  PK: "children planet", GK: "rivals planet", DK: "spouse planet", PiK: "father planet",
};

function keepCase(src: string, out: string): string {
  return src[0] === src[0].toLowerCase() ? out.charAt(0).toLowerCase() + out.slice(1) : out;
}

/** Mechanical fixes; safe to run on any text more than once. */
export function sanitizeNarrative(text: string): string {
  let s = text.replace(/\r\n?/g, "\n");
  s = s.replace(/\*\*|__/g, "").replace(/^(\s*)[*•]\s+/gm, "$1- ").replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1$2");
  s = s.replace(/\s*·\s*/g, ", ");
  s = s.replace(/\bLagna lord\b/gi, (m) => keepCase(m, "Ascendant lord"));
  s = s.replace(/\bLagnesh(a)?\b/gi, "Ascendant lord");
  s = s.replace(/\bChandra Lagna\b/gi, "Moon sign");
  s = s.replace(/\bLagnas?\b/gi, (m) => keepCase(m, "Ascendant"));
  s = s.replace(/\bJanma Ras(h)?i\b/gi, "Moon sign");
  s = s.replace(/\bJanma Nakshatra\b/gi, "Birth star");
  s = s.replace(/\bRas(h)?i chart\b/gi, (m) => keepCase(m, "birth chart"));
  s = s.replace(/\bRas(h)?is\b/gi, (m) => keepCase(m, "signs"));
  s = s.replace(/\bRas(h)?i\b/gi, (m) => keepCase(m, "Moon sign"));
  s = s.replace(/\bNavagrahas?\b/gi, "nine planets");
  s = s.replace(/\bGrahas\b/gi, (m) => keepCase(m, "planets"));
  s = s.replace(/\bGraha\b/gi, (m) => keepCase(m, "planet"));
  s = s.replace(/\bVimshottari Mahadashas?\b/gi, "Vimshottari main period");
  s = s.replace(/\bMahadashas?\b/gi, (m) => keepCase(m, "main period"));
  s = s.replace(/\bPratyantar ?dashas?\b/gi, (m) => keepCase(m, "sub-sub-period"));
  s = s.replace(/\bAntar ?dashas?\b/gi, (m) => keepCase(m, "sub-period"));
  s = s.replace(/\bYogini Dashas?\b/gi, "Yogini periods");
  s = s.replace(/\bDashas\b/gi, (m) => keepCase(m, "planet periods"));
  s = s.replace(/\bDasha\b/gi, (m) => keepCase(m, "planet period"));
  s = s.replace(/\bD-?(\d{1,2})\b(\s+chart)?/g, (m, n) => {
    const name = VARGA_NAME[`D${n}`];
    if (!name) return m;
    return n === "1" ? "birth chart" : `${name.replace(/ \(.*\)$/, "")} chart`;
  });
  s = s.replace(/\b(AK|AmK|BK|MK|PK|GK|DK|PiK)\b/g, (m) => KARAKA[m]);
  s = s.replace(/\b(Su|Mo|Ju|Ve|Sa|Ra|Ke)\b/g, (m) => ABBR[m]);
  s = s.replace(/\be\.g\.,?/gi, "for example").replace(/\bi\.e\.,?/gi, "that is").replace(/,?\s*\betc\.?(?=[\s,;:)]|$)/gi, " and so on");
  s = s.replace(/\bapprox\.\s*/gi, "about ").replace(/\bvs\.?\s/gi, "versus ");
  s = s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ");
  return s.trim();
}

export interface QaResult { ok: boolean; problems: string[] }

/** Reject text the report must not print. Run after sanitizeNarrative. */
export function qaNarrative(text: string): QaResult {
  const problems: string[] = [];
  for (const r of [...STYLE, ...CONTENT]) {
    const m = r.re.exec(text);
    if (m) problems.push(`${r.why}: "${m[0]}"`);
  }
  return { ok: problems.length === 0, problems };
}

/**
 * Last resort after the final attempt: drop the sentences that break a rule
 * and keep the rest, so one bad sentence never fails a paid report.
 */
export function dropBadSentences(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      if (!qaNarrative(line).ok) {
        const kept = line.split(/(?<=[.!?])\s+/).filter((s) => qaNarrative(s).ok);
        return kept.join(" ");
      }
      return line;
    })
    .filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()))
    .join("\n")
    .trim();
}
