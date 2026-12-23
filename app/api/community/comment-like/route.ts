// Like or unlike a comment: POST { commentId } / DELETE { commentId }.
import { supabaseAdmin } from "@/lib/supabase";
import { isId } from "@/lib/community";
import { bad, failed, json, readBody, signInRequired, viewer, visiblePost } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

async function handle(req: Request, on: boolean) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { commentId?: unknown } | null;
  if (!isId(body?.commentId)) return bad("bad_comment");
  try {
    if (on) {
      const { data: c } = await sb.from("community_comments").select("post_id, hidden").eq("id", body.commentId).maybeSingle();
      if (!c || c.hidden || !(await visiblePost(sb, me.id, c.post_id as string))) return bad("not_found", 404);
      const { error } = await sb.from("community_comment_likes")
        .upsert({ user_id: me.id, comment_id: body.commentId }, { onConflict: "user_id,comment_id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from("community_comment_likes").delete().eq("user_id", me.id).eq("comment_id", body.commentId);
      if (error) throw new Error(error.message);
    }
    return json({ ok: true, liked: on });
  } catch {
    return failed();
  }
}

export const POST = (req: Request) => handle(req, true);
export const DELETE = (req: Request) => handle(req, false);
