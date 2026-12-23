// Report a post or a comment: POST { postId | commentId, reason, note? }.
// Once per person per post (or comment); three different people hide it
// (the trigger in migration 028). Reporting again answers ok.
import { supabaseAdmin } from "@/lib/supabase";
import { validateReport } from "@/lib/community";
import { bad, failed, json, readBody, signInRequired, viewer } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const v = validateReport(await readBody(req));
  if (!v.ok) return bad(v.error);
  const { postId, commentId, reason, note } = v.value;
  try {
    const target = postId
      ? await sb.from("community_posts").select("author_id").eq("id", postId).maybeSingle()
      : await sb.from("community_comments").select("author_id").eq("id", commentId!).maybeSingle();
    if (!target.data) return bad("not_found", 404);
    if (target.data.author_id === me.id) return bad("own_content");
    const { error } = await sb.from("community_reports")
      .insert({ reporter_id: me.id, post_id: postId, comment_id: commentId, reason, note });
    // 23505: already reported by this person, which is fine
    if (error && error.code !== "23505") throw new Error(error.message);
    return json({ ok: true });
  } catch {
    return failed();
  }
}
