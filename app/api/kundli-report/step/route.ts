// Complete Kundli report: one unit of work. POST { id } → { status, stage, progress }.
// Owner only. Writes the next sections or renders the PDF; safe to call
// repeatedly and concurrently (a locked report just reports its state).
import { userFromRequest } from "@/lib/premium-server";
import { supabaseAdmin } from "@/lib/supabase";
import { bad, readJson } from "@/lib/reports/http";
import { loadOwnReport, runStep } from "@/lib/kundli-report/store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const user = await userFromRequest(req, sb);
  if (!user) return Response.json({ error: "sign_in_required" }, { status: 401 });
  const body = (await readJson(req)) as { id?: unknown } | undefined;
  const id = typeof body?.id === "string" ? body.id : "";
  const row = await loadOwnReport(sb, id, user.id);
  if (!row) return bad("not_found", {}, 404);
  return Response.json(await runStep(row));
}
