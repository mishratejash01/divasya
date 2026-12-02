// ============================================================================
//  DIVASYA · Reports — hand a PDF to the phone (server only)
//  Uploaded to the private "reports" bucket and returned as a one-hour signed
//  link on the Supabase host. A link to another host opens in the phone's
//  browser from the app shells, and that browser can show and save a PDF;
//  the app's WebView cannot.
// ============================================================================

import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../supabase";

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
    return { url: signed.data.signedUrl };
  } catch (e) {
    return { error: (e as Error).message || "storage unavailable" };
  }
}
