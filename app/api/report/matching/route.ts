// Kundli Matching report as a PDF. Same input as /api/matching; returns a
// one-hour signed link to the file.
import { requirePremium } from "@/lib/premium-server";
import { bad, matchFromBody, readJson } from "@/lib/reports/http";
import { buildMatchingReport } from "@/lib/reports/matching";
import { deliverPdf } from "@/lib/reports/deliver";
import { reportFileName } from "@/lib/reports/input";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const g = await requirePremium(req, "matching");
  if (!g.ok) return g.response;
  const r = await matchFromBody(await readJson(req));
  if (r instanceof Response) return r;

  let bytes: Uint8Array;
  try {
    bytes = await buildMatchingReport({ match: r.match });
  } catch (e) {
    console.error("matching report: build failed", e);
    return bad("report_failed", {}, 500);
  }
  const label = [r.match.groom.name, r.match.bride.name].filter(Boolean).join(" and ");
  const out = await deliverPdf("matching", bytes, reportFileName("Matching", label));
  if ("error" in out) {
    console.error("matching report: delivery failed", out.error);
    return bad("delivery_failed", {}, 502);
  }
  return Response.json({ url: out.url });
}
