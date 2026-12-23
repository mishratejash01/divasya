// Complete Kundli report: start. POST { name, dob, tob?, place } → { id }.
// Paid (premium product "kundli_complete") and signed in. Computes the facts
// here (deterministic, about 2 s) and queues the writing; /step does the rest.
// The same person entered again returns the existing report instead of a new one.
import { requirePremium } from "@/lib/premium-server";
import { supabaseAdmin } from "@/lib/supabase";
import { bad, readJson } from "@/lib/reports/http";
import { parseBirthInput } from "@/lib/reports/input";
import { resolvePerson } from "@/lib/reports/resolve";
import { computeReportFacts } from "@/lib/kundli-report/facts";
import { PRODUCT_ID, inputHash, progressOf } from "@/lib/kundli-report/plan";
import { TABLE, stateOf, type ReportRow } from "@/lib/kundli-report/store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const g = await requirePremium(req, PRODUCT_ID);
  if (!g.ok) return g.response;
  if (!g.user) return Response.json({ error: "sign_in_required", product: PRODUCT_ID }, { status: 401 });
  const p = parseBirthInput(await readJson(req));
  if (!p.ok) return bad(p.error);

  const sb = supabaseAdmin();
  const hash = inputHash(p.value);
  const { data: existing } = await sb
    .from(TABLE)
    .select("id, status, stage, progress, error")
    .eq("user_id", g.user.id)
    .eq("input_hash", hash)
    .neq("status", "failed")
    .order("created_at", { ascending: false })
    .limit(1);
  const prev = (existing as Pick<ReportRow, "id" | "status" | "stage" | "progress" | "error">[] | null)?.[0];
  if (prev) return Response.json({ id: prev.id, ...stateOf(prev), reused: true });

  const person = await resolvePerson(p.value);
  if (!person) return bad("place_not_found");
  let facts;
  try {
    facts = await computeReportFacts(p.value, person.placeLabel, person.kundli);
  } catch (e) {
    console.error("kundli report: facts failed", e);
    return bad("report_failed", {}, 500);
  }
  const st = progressOf({});
  const { data, error } = await sb
    .from(TABLE)
    .insert({
      user_id: g.user.id, input: p.value, input_hash: hash,
      status: st.status, stage: st.stage, progress: st.progress,
      sections: { facts, text: {}, attempts: {} },
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("kundli report: insert failed", error);
    return bad("report_failed", {}, 500);
  }
  return Response.json({ id: data.id, ...st });
}
