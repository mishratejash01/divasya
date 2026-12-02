// Janma Kundli report as a PDF. POST { name, dob, tob?, place }; returns a
// one-hour signed link to the file.
import { requirePremium } from "@/lib/premium-server";
import { bad, readJson } from "@/lib/reports/http";
import { parseBirthInput, reportFileName } from "@/lib/reports/input";
import { resolvePerson } from "@/lib/reports/resolve";
import { buildKundliReport } from "@/lib/reports/kundli";
import { deliverPdf } from "@/lib/reports/deliver";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const g = await requirePremium(req, "kundli_report");
  if (!g.ok) return g.response;
  const p = parseBirthInput(await readJson(req));
  if (!p.ok) return bad(p.error);
  const person = await resolvePerson(p.value);
  if (!person) return bad("place_not_found");

  let bytes: Uint8Array;
  try {
    bytes = await buildKundliReport({ person: p.value, placeLabel: person.placeLabel, kundli: person.kundli });
  } catch (e) {
    console.error("kundli report: build failed", e);
    return bad("report_failed", {}, 500);
  }
  const out = await deliverPdf("kundli", bytes, reportFileName("Kundli", p.value.name));
  if ("error" in out) {
    console.error("kundli report: delivery failed", out.error);
    return bad("delivery_failed", {}, 502);
  }
  return Response.json({ url: out.url });
}
