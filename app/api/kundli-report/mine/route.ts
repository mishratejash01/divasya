// Complete Kundli report: the signed-in user's reports, newest first.
// GET → { report: latest | null, reports: [...] }; the latest carries a
// download url when done.
import { userFromRequest } from "@/lib/premium-server";
import { supabaseAdmin } from "@/lib/supabase";
import { signedUrl, TABLE, type ReportRow } from "@/lib/kundli-report/store";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const sb = supabaseAdmin();
  const user = await userFromRequest(req, sb);
  if (!user) return Response.json({ error: "sign_in_required" }, { status: 401 });
  const { data } = await sb
    .from(TABLE)
    .select("id, user_id, input, status, stage, progress, error, pdf_path, created_at, updated_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const rows = (data ?? []) as ReportRow[];
  const reports = rows.map((r) => ({
    id: r.id, status: r.status, stage: r.stage, progress: r.progress,
    ...(r.status === "failed" ? { error: r.error } : {}),
    name: r.input?.name ?? "", dob: r.input?.dob ?? "", tob: r.input?.tob ?? null, place: r.input?.place ?? "",
    created_at: r.created_at, updated_at: r.updated_at,
  }));
  const latest = reports[0] ?? null;
  const url = rows[0] ? await signedUrl(rows[0]) : null;
  return Response.json({ report: latest ? { ...latest, ...(url ? { url } : {}) } : null, reports });
}
