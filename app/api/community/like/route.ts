// Like or unlike a post: POST { postId } / DELETE { postId }. Answers with
// what the post now shows, in words only.
import { supabaseAdmin } from "@/lib/supabase";
import { isId } from "@/lib/community";
import { bad, failed, json, readBody, signInRequired, viewer, visiblePost } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

async function handle(req: Request, on: boolean) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { postId?: unknown } | null;
  if (!isId(body?.postId)) return bad("bad_post");
  try {
    if (on) {
      if (!(await visiblePost(sb, me.id, body.postId))) return bad("not_found", 404);
      const { error } = await sb.from("community_likes")
        .upsert({ user_id: me.id, post_id: body.postId }, { onConflict: "user_id,post_id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from("community_likes").delete().eq("user_id", me.id).eq("post_id", body.postId);
      if (error) throw new Error(error.message);
    }
    return json({ ok: true, liked: on });
  } catch {
    return failed();
  }
}

export const POST = (req: Request) => handle(req, true);
export const DELETE = (req: Request) => handle(req, false);
