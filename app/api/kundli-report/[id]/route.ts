// Complete Kundli report: status. GET → { status, stage, progress, url? }.
// url is a one-hour signed download link, present once the report is done.
import { userFromRequest } from "@/lib/premium-server";
import { supabaseAdmin } from "@/lib/supabase";
import { bad } from "@/lib/reports/http";
import { loadOwnReport, signedUrl, stateOf } from "@/lib/kundli-report/store";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = supabaseAdmin();
  const user = await userFromRequest(req, sb);
  if (!user) return Response.json({ error: "sign_in_required" }, { status: 401 });
  const row = await loadOwnReport(sb, id, user.id);
  if (!row) return bad("not_found", {}, 404);
  const url = await signedUrl(row);
  return Response.json({ id: row.id, ...stateOf(row), ...(url ? { url } : {}) });
}
