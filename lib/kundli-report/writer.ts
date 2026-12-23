// ============================================================================
//  DIVASYA · Complete Kundli report — the writer (server only)
//  One LLM call per group of units, through the same Gemini helper and key
//  (GEMINI_API_KEY) as the app's other AI features. The prompt hands over the
//  fact sheet and nothing else to go on: interpret only these facts, never
//  invent a position, yoga, dosha or date. Every unit then goes through the
//  QA pass before it is stored.
// ============================================================================

import { generateText } from "../ai";
import type { ReportFacts } from "./facts";
import { groupDigest } from "./digest";
import { parseUnits, type Group } from "./plan";
import { dropBadSentences, qaNarrative, sanitizeNarrative } from "./qa";
import { PLANET_NAME, SIGNS, HOUSE_TOPIC, ordinal } from "./format";

/**
 * Quality first, within the time box: full Flash without thinking leads
 * (the AI Jyotishi chat's model), the current Flash alias next, Flash-Lite
 * as the net when Flash is throttled.
 */
export const REPORT_MODELS = [
  { model: "gemini-2.5-flash", thinking: { thinkingBudget: 0 } },
  { model: "gemini-flash-latest", thinking: { thinkingLevel: "low" } },
  { model: "gemini-flash-lite-latest", thinking: { thinkingLevel: "minimal" } },
  { model: "gemini-2.5-flash-lite", thinking: { thinkingBudget: 0 } },
];

/** Time one LLM call may take; the step route has 60 s in all. */
export const WRITE_TIMEOUT_MS = 44000;

export const SYSTEM = `You write parts of Divasya's paid "Complete Kundli report", a Vedic astrology report for one person.

FACTS
- Interpret ONLY the facts in the fact sheet. Every sign, house, degree, strength, aspect, yoga, dosha, planet period and date you mention must appear in the fact sheet, exactly as written there. Copy dates exactly; never work out new dates or positions.
- If something is not in the fact sheet, do not mention it. Never invent a placement, an aspect, a yoga or a dosha. Only the yogas listed under "YOGAS FOUND BY THE ENGINE" are present; name no other yoga or dosha except the ones under CHECKS.
- No numerology, no lucky numbers or colours, no "life map", and never mention features, doshas or yogas "to come" or in future editions.
- Health: describe tendencies and healthy habits only; no diagnosis, no cures, and suggest a doctor for anything medical. Money: tendencies and timing only; no promises, no investment advice. Never guarantee any outcome.

STYLE
- Plain, warm, modern English. Short sentences. Address the reader as "you". Balanced: strengths first, then what asks for care, then what to do.
- Tie each statement to a fact ("because Saturn sits in your 10th house").
- Vocabulary: say Ascendant (never Lagna), Moon sign (never Rashi), Birth star, planet (never Graha), planet period, main period, sub-period, sub-sub-period (never Dasha, Mahadasha or Antardasha).
- Full planet names (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu); never abbreviations such as Su, Mo, D9, D10, AK, DK, e.g., i.e., etc. Say "the Navamsa" and "the career chart (Dasamsa)".
- Never use the character "·". No markdown bold or italics, no tables, no emojis, no exclamation marks.
- You may mark at most two short phrases per part: [[good:phrase]] for something clearly supportive, [[care:phrase]] for something that asks for care.

FORMAT
- Start each part with a line "=== <part id>" exactly as given, then its text. After the last part write a line "=== end".
- Inside a part: paragraphs separated by a blank line; "## " starts a subheading; "- " starts a bullet. Do not repeat the part's title as a heading.`;

/** What each unit covers. */
export function unitBrief(id: string, f: ReportFacts): string {
  if (id.startsWith("planet_")) {
    const p = id.slice(7);
    return `The planet ${PLANET_NAME[p]} in this chart. Subheadings: "What ${PLANET_NAME[p]} stands for", "In your chart" (sign, house, birth star, dignity, houses ruled and looked at), "In the Navamsa and the career chart", "When it is active" (its periods from the fact sheet if listed), "Working with it" (two or three practical suggestions).`;
  }
  if (id.startsWith("house_")) {
    const h = Number(id.slice(6));
    const sign = f.houses[h - 1]?.sign ?? 0;
    return `The ${ordinal(h)} house (${HOUSE_TOPIC[h - 1]}), in ${SIGNS[sign]}: what the house covers, its sign, its lord and where the lord sits, the planets in it and looking at it, its strength score, and the practical meaning. No subheadings; two or three paragraphs.`;
  }
  const B: Record<string, string> = {
    summary: `A quick summary of the whole chart, written as an opening paragraph followed by six short subheadings: "Who you are", "Career", "Love and marriage", "Health", "Money", "Right now". End with one paragraph introducing the best and toughest times listed in the fact sheet (the PDF prints that table right after your text).`,
    charts: `Commentary on the birth chart and the Navamsa (both drawn just above your text). Subheadings "Birth chart" (which houses hold which planets, which are empty and why an empty house is read through its lord) and "Navamsa chart" (the Navamsa Ascendant, planets strong or weak there, vargottama planets).`,
    vargas: `Commentary on the sixteen divisional charts (drawn after your text). Explain what divisional charts are, then pick out the most telling points from the career chart (Dasamsa), the Saptamsa, the Hora and two or three others. Remind the reader the finest divisions depend on an exact birth time.`,
    birth: `The panchang of the birth day (weekday, lunar day, star of the day, yoga of the day, karana, lunar month) and what each traditionally suggests about temperament, in plain words. The tables are printed above your text.`,
    positions: `How to read the planet positions table printed above: dignity, retrograde, combust, vargottama, and the aspects. Point out the three or four most important things in this chart's positions.`,
    pillars: `The three pillars, with subheadings "Your Ascendant: <sign>", "Your Moon sign: <sign>", "Your Birth star: <star>, quarter <n>". For each: what it means, what it says about this person (the lord, its placement), strengths, what asks for care. About 400 words each.`,
    career: `Career, with subheadings "The 10th house", "The career lord", "The career chart (Dasamsa)", "Fields that fit", "Job or business?", "Career timing" (using planet periods from the fact sheet only).`,
    love: `Love and marriage, with subheadings "The 7th house of partnership", "Venus: how you love", "The 5th house of romance", "The Navamsa: marriage over time", "Mars check", "Timing", "Advice".`,
    health: `Health and wellbeing (tendencies, not diagnosis), with subheadings "Overall vitality", "Points to watch", "Sade Sati and your health" (only what the fact sheet says about Sade Sati), "What suits you". Close with one sentence that this is not medical advice.`,
    periods: `Planet periods in full (the tables are printed by the PDF). Explain the Vimshottari system briefly, then subheadings "The past, briefly", "Now: the <lord> main period", "The sub-periods ahead" (walk through each remaining sub-period of the running main period with its dates), "Next: the <lord> main period", "Then: the <lord> main period". Use the best and toughest times listed.`,
    yogini: `Yogini periods: what the 36-year Yogini cycle is, which Yogini runs now and what its linked planet means for this chart, and the next two Yoginis with dates. Subheadings "Now: <name>", "Next: <name>", "Then: <name>".`,
    months: `The next 12 months, month by month. One opening paragraph, then a subheading "## <Month> <Year>" for each of the twelve months in the window, each with one paragraph (about 140 words) combining the planet periods running that month, dated events (ingresses and stations, with their dates as given) and the slow planets' houses. Practical, specific, calm.`,
    doshas: `Doshas and Sade Sati. Subheadings "Mars check (Mangal dosha)", "Kaal Sarp", "Kemadruma Yoga" (only if present; otherwise one sentence under Kaal Sarp saying it is not present), "Sade Sati" (current status, the cycles listed, what it means for this chart, practical guidance), "Saturn in the 4th and 8th from the Moon".`,
    yogas: `The yogas found by the engine, one subheading per yoga present (its name), explaining how it forms in this chart (from its factors) and what it gives. Then a subheading "Combinations not found" naming briefly the checked yogas that are not present. Only yogas from the engine's list.`,
    soul: `Soul purpose from the Chara Karakas. Subheadings "Your soul planet: <planet>", "The soul planet in the Navamsa", "Your career guide: <planet>", "Your spouse planet: <planet>", "Your public image (Arudha)".`,
    remedies: `Remedies. An opening paragraph (remedies direct attention and effort; pick one or two). Subheadings "Mantras" (why each planet in the remedy plan, how to recite; the PDF prints the mantra table), "Charity", "Fasting day", "Gemstone (with caution)" (state the gemstone rule from the fact sheet exactly, with the caution and the advice to consult an astrologer in person), "Daily habits that work as remedies" (one bullet per planet in the plan).`,
  };
  return B[id] ?? "";
}

export function buildPrompt(group: Group, f: ReportFacts, missing?: string[]): string {
  const units = group.units.filter((u) => !missing || missing.includes(u.id));
  const parts = units.map((u) => `=== ${u.id}\nAbout ${u.words} words. ${unitBrief(u.id, f)}`).join("\n\n");
  return `FACT SHEET\n${groupDigest(group.id, f)}\n\nWRITE THESE PARTS, in this order:\n\n${parts}\n\nRemember: only the facts above, house style, "=== <part id>" before each part and "=== end" after the last.`;
}

export interface WriteResult { units: Record<string, string>; problems: string[] }

/**
 * Write the pending units of one group. Units that fail QA are left out (to
 * be written again on the next attempt), except on the last attempt, where
 * the offending sentences are dropped instead.
 */
export async function writeGroup(group: Group, f: ReportFacts, pending: string[], lastAttempt: boolean, timeoutMs = WRITE_TIMEOUT_MS): Promise<WriteResult> {
  const words = group.units.filter((u) => pending.includes(u.id)).reduce((a, u) => a + u.words, 0);
  const reply = await generateText({
    system: SYSTEM,
    prompt: buildPrompt(group, f, pending),
    maxOutputTokens: Math.min(8192, Math.round(words * 2.2) + 600),
    temperature: 0.6,
    models: REPORT_MODELS,
    timeoutMs,
  });
  if (!reply) return { units: {}, problems: ["no reply from the model"] };
  return checkUnits(parseUnits(reply, pending), lastAttempt);
}

/** QA every parsed unit; keep the clean ones. */
export function checkUnits(parsed: Record<string, string>, lastAttempt: boolean): WriteResult {
  const units: Record<string, string> = {};
  const problems: string[] = [];
  for (const [id, raw] of Object.entries(parsed)) {
    let text = sanitizeNarrative(raw);
    const qa = qaNarrative(text);
    if (!qa.ok) {
      problems.push(`${id}: ${qa.problems.join(", ")}`);
      if (!lastAttempt) continue;
      text = dropBadSentences(text);
    }
    if (text.length > 40) units[id] = text;
  }
  return { units, problems };
}
