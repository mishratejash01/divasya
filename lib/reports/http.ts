// ============================================================================
//  DIVASYA · Reports — request plumbing shared by the matching and report APIs
// ============================================================================

import type { BirthInput } from "./input";
import { parseMatchInput, type Who } from "./input";
import { analyseMatch, type MatchResult } from "./match";
import { resolvePerson } from "./resolve";
import type { PersonChart } from "./match";

export const bad = (error: string, extra: Record<string, unknown> = {}, status = 400) =>
  Response.json({ error, ...extra }, { status });

export async function readJson(req: Request): Promise<unknown> {
  try { return await req.json(); } catch { return undefined; }
}

/** Body → both charts → the match, or a 400 naming the field and the person. */
export async function matchFromBody(body: unknown): Promise<{ match: MatchResult; groom: PersonChart; bride: PersonChart } | Response> {
  const p = parseMatchInput(body);
  if (!p.ok) return bad(p.error, p.who ? { who: p.who } : {});
  const people = await Promise.all([resolvePerson(p.value.groom), resolvePerson(p.value.bride)]);
  const missing = (["groom", "bride"] as Who[]).find((_, i) => !people[i]);
  if (missing) return bad("place_not_found", { who: missing });
  const [groom, bride] = people as [PersonChart, PersonChart];
  return { match: analyseMatch(groom, bride), groom, bride };
}

export type { BirthInput };
