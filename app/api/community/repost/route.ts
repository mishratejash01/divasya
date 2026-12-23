// Repost or undo: POST { postId, thought? } reposts (or sets the one-line
// thought on an existing repost), DELETE { postId } removes it.
import { supabaseAdmin } from "@/lib/supabase";
import { cleanThought, isId } from "@/lib/community";
import { bad, failed, json, readBody, signInRequired, viewer, visiblePost } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { postId?: unknown; thought?: unknown } | null;
  if (!isId(body?.postId)) return bad("bad_post");
  const thought = cleanThought(body.thought);
  if (thought === false) return bad("thought_too_long");
  try {
    if (!(await visiblePost(sb, me.id, body.postId))) return bad("not_found", 404);
    const { data: had } = await sb.from("community_reposts").select("post_id")
      .eq("user_id", me.id).eq("post_id", body.postId).maybeSingle();
    const { error } = had
      // adding a thought keeps the repost where it is in the feed
      ? await sb.from("community_reposts").update({ thought }).eq("user_id", me.id).eq("post_id", body.postId)
      : await sb.from("community_reposts").insert({ user_id: me.id, post_id: body.postId, thought });
    if (error) throw new Error(error.message);
    return json({ ok: true, reposted: true, thought });
  } catch {
    return failed();
  }
}

export async function DELETE(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { postId?: unknown } | null;
  if (!isId(body?.postId)) return bad("bad_post");
  try {
    const { error } = await sb.from("community_reposts").delete().eq("user_id", me.id).eq("post_id", body.postId);
    if (error) throw new Error(error.message);
    return json({ ok: true, reposted: false });
  } catch {
    return failed();
  }
}
