// ============================================================================
//  DIVASYA · Complete Kundli report — the plan (pure)
//  Sections of the report (as in the approved sample), the narrative units
//  the writer fills, how those units are grouped into LLM calls so every
//  /step finishes well inside Vercel's 60 s, and the stage / progress math
//  the screen shows. No I/O here, so all of it is unit tested.
// ============================================================================

import { createHash } from "node:crypto";
import type { BirthInput } from "../reports/input";
import { PLANETS } from "./format";

/** Bump when the facts, prompts or layout change so an old 'done' report is not reused. */
export const REPORT_VERSION = 1;
export const PRODUCT_ID = "kundli_complete";

export type Stage = "chart" | "planets" | "timeline" | "remedies" | "pdf";
export const STAGES: Stage[] = ["chart", "planets", "timeline", "remedies", "pdf"];
export type Status = "queued" | "writing" | "rendering" | "done" | "failed";

/** Report sections in reading order (contents page). */
export const SECTIONS: { id: string; title: string }[] = [
  { id: "read", title: "How to read this report" },
  { id: "summary", title: "Quick summary" },
  { id: "charts", title: "Your birth chart" },
  { id: "vargas", title: "All sixteen divisional charts" },
  { id: "birth", title: "Birth details and panchang at birth" },
  { id: "positions", title: "Planet positions in depth" },
  { id: "pillars", title: "Moon sign, Ascendant and Birth star" },
  { id: "planets", title: "The nine planets one by one" },
  { id: "houses", title: "The twelve houses one by one" },
  { id: "career", title: "Career" },
  { id: "love", title: "Love and marriage" },
  { id: "health", title: "Health and wellbeing" },
  { id: "periods", title: "Planet periods in full" },
  { id: "yogini", title: "Yogini periods" },
  { id: "months", title: "The next 12 months" },
  { id: "doshas", title: "Doshas and Sade Sati" },
  { id: "yogas", title: "Yogas found in your chart" },
  { id: "soul", title: "Soul purpose (Chara Karakas)" },
  { id: "remedies", title: "Remedies" },
  { id: "glossary", title: "Glossary" },
];

/** One narrative unit the writer produces; `words` is the length asked for. */
export interface Unit { id: string; words: number }
export interface Group { id: string; stage: Exclude<Stage, "pdf">; units: Unit[] }

const planetUnits = (ids: readonly string[], words: number): Unit[] => ids.map((p) => ({ id: `planet_${p}`, words }));
const houseUnits = (from: number, to: number, words: number): Unit[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ id: `house_${from + i}`, words }));

/**
 * LLM calls, in order. Each asks for roughly 1,500 to 2,400 words (about
 * 2,000 to 3,300 output tokens), which a Flash model writes in 15 to 30 s.
 * Stages follow the contract: chart, planets, timeline, remedies, then pdf.
 */
export const GROUPS: Group[] = [
  { id: "g_overview", stage: "chart", units: [{ id: "summary", words: 330 }, { id: "charts", words: 360 }, { id: "vargas", words: 330 }, { id: "birth", words: 360 }] },
  { id: "g_pillars", stage: "chart", units: [{ id: "positions", words: 390 }, { id: "pillars", words: 1030 }] },
  { id: "g_planets_a", stage: "planets", units: planetUnits(PLANETS.slice(0, 5), 370) },
  { id: "g_planets_b", stage: "planets", units: planetUnits(PLANETS.slice(5), 370) },
  { id: "g_houses", stage: "planets", units: [...houseUnits(1, 12, 160)] },
  { id: "g_life", stage: "planets", units: [{ id: "career", words: 770 }, { id: "love", words: 640 }, { id: "health", words: 520 }] },
  { id: "g_periods", stage: "timeline", units: [{ id: "periods", words: 1120 }, { id: "yogini", words: 470 }] },
  { id: "g_months", stage: "timeline", units: [{ id: "months", words: 1630 }] },
  { id: "g_doshas", stage: "remedies", units: [{ id: "doshas", words: 770 }, { id: "yogas", words: 520 }, { id: "soul", words: 470 }] },
  { id: "g_remedies", stage: "remedies", units: [{ id: "remedies", words: 770 }] },
];

export const ALL_UNITS: string[] = GROUPS.flatMap((g) => g.units.map((u) => u.id));

/** How many groups one /step writes at once (in parallel). */
export const GROUPS_PER_STEP = 2;
/** A group that failed this many times fails the report. */
export const MAX_ATTEMPTS = 4;

export const groupDone = (g: Group, text: Record<string, string>): boolean => g.units.every((u) => !!text[u.id]?.trim());

/** The next groups to write: pending ones in plan order, at most `n`. */
export function nextGroups(text: Record<string, string>, n = GROUPS_PER_STEP): Group[] {
  return GROUPS.filter((g) => !groupDone(g, text)).slice(0, n);
}

export interface Progress { status: Status; stage: Stage; progress: number }

/**
 * Where a report stands. Facts are computed in /start (5 %), every written
 * group adds an equal share up to 90 %, rendering is 95 %, done is 100 %.
 */
export function progressOf(text: Record<string, string>, o: { pdf?: boolean; failed?: boolean; rendering?: boolean } = {}): Progress {
  const done = GROUPS.filter((g) => groupDone(g, text)).length;
  const pending = GROUPS.find((g) => !groupDone(g, text));
  const stage: Stage = pending ? pending.stage : "pdf";
  if (o.pdf) return { status: "done", stage: "pdf", progress: 100 };
  const progress = pending ? Math.round(5 + (85 * done) / GROUPS.length) : 95;
  if (o.failed) return { status: "failed", stage, progress };
  if (!pending) return { status: "rendering", stage, progress };
  return { status: done === 0 && !o.rendering ? "queued" : "writing", stage, progress };
}

/** Same person, same report: a stable key over the cleaned input and the report version. */
export function inputHash(input: BirthInput): string {
  const key = JSON.stringify([
    REPORT_VERSION,
    input.name.trim().toLowerCase(),
    input.dob,
    input.tob ?? "",
    input.place.trim().toLowerCase().replace(/\s+/g, " "),
  ]);
  return createHash("sha256").update(key).digest("hex");
}

/**
 * Parse the writer's reply: "=== unit_id" lines start each unit and "=== end"
 * closes the reply. A unit counts only when another marker follows it, so a
 * reply cut off by the token limit never stores half a section.
 */
export function parseUnits(reply: string, expected: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const want = new Set(expected);
  const re = /^[ \t]*={3,}[ \t]*([a-z0-9_]+)[ \t]*=*[ \t]*$/gim;
  const marks: { id: string; at: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(reply))) marks.push({ id: m[1].toLowerCase(), at: m.index, end: m.index + m[0].length });
  marks.forEach((mk, i) => {
    if (!want.has(mk.id) || i + 1 >= marks.length) return;
    const body = reply.slice(mk.end, marks[i + 1].at).trim();
    if (body.length > 40) out[mk.id] = body;
  });
  return out;
}
