// Kundli Matching: Ashtakoota Guna Milan, Nadi and Bhakoot, Mangal dosha for
// a groom and a bride. POST { groom: {name, dob, tob?, place}, bride: {…} }.
import { requirePremium } from "@/lib/premium-server";
import { matchFromBody, readJson } from "@/lib/reports/http";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const g = await requirePremium(req, "matching");
  if (!g.ok) return g.response;
  const r = await matchFromBody(await readJson(req));
  if (r instanceof Response) return r;
  return Response.json(r.match);
}
