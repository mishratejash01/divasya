// ============================================================================
//  DIVASYA · Reports — hand a PDF to the phone (server only)
//  Uploaded to the private "reports" bucket and returned as a one-hour signed
//  link on the Supabase host. A link to another host opens in the phone's
//  browser from the app shells, and that browser can show and save a PDF;
//  the app's WebView cannot.
// ============================================================================

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "../supabase";
import { staleReportPaths } from "./cleanup";

const BUCKET = "reports";
const LINK_SECONDS = 3600;

export async function deliverPdf(folder: "kundli" | "matching", bytes: Uint8Array, fileName: string): Promise<{ url: string } | { error: string }> {
  const path = `${folder}/${randomUUID()}.pdf`;
  try {
    const sb = supabaseAdmin();
    const up = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (up.error) return { error: `upload: ${up.error.message}` };
    // download: the browser saves it under a readable name instead of the uuid
    const signed = await sb.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS, { download: fileName });
    if (signed.error || !signed.data?.signedUrl) return { error: `sign: ${signed.error?.message ?? "no url"}` };
    // housekeeping after the link is ready; it never delays or fails a report
    await pruneOld(sb, folder);
    return { url: signed.data.signedUrl };
  } catch (e) {
    return { error: (e as Error).message || "storage unavailable" };
  }
}

/** Remove this folder's PDFs older than a day (oldest first, a page at a time). */
async function pruneOld(sb: SupabaseClient, folder: string): Promise<void> {
  try {
    const { data } = await sb.storage.from(BUCKET).list(folder, { limit: 100, sortBy: { column: "created_at", order: "asc" } });
    const stale = staleReportPaths(folder, data ?? [], Date.now());
    if (stale.length) await sb.storage.from(BUCKET).remove(stale);
  } catch {
    /* best effort: the next report tries again */
  }
}
