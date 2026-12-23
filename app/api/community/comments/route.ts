// Comments on a post. GET ?postId= lists them (oldest first, replies one
// level deep), POST { postId, text, parentId? } adds one (at most 60 a day).
import { supabaseAdmin } from "@/lib/supabase";
import { COMMENTS_PER_DAY, isId, validateComment } from "@/lib/community";
import {
  bad, commentsFor, failed, guardError, json, people, readBody, signInRequired, viewer, visiblePost,
} from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const postId = new URL(req.url).searchParams.get("postId");
  if (!isId(postId)) return bad("bad_post");
  const sb = supabaseAdmin();
  try {
    const me = (await viewer(req, sb))?.id ?? null;
    if (!(await visiblePost(sb, me, postId))) return bad("not_found", 404);
    return json({ comments: await commentsFor(sb, me, postId) });
  } catch {
    return failed();
  }
}

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const v = validateComment(await readBody(req));
  if (!v.ok) return bad(v.error);
  const { postId, text } = v.value;
  let parentId = v.value.parentId;

  try {
    if (!(await visiblePost(sb, me.id, postId))) return bad("not_found", 404);
    if (parentId) {
      const { data: parent } = await sb.from("community_comments").select("post_id, parent_id, hidden")
        .eq("id", parentId).maybeSingle();
      if (!parent || parent.post_id !== postId || parent.hidden) return bad("bad_parent");
      // one level only: a reply to a reply joins the same thread
      if (parent.parent_id) parentId = parent.parent_id as string;
    }
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await sb.from("community_comments").select("id", { count: "exact", head: true })
      .eq("author_id", me.id).gte("created_at", since);
    if ((count ?? 0) >= COMMENTS_PER_DAY) return bad("rate_limited", 429);

    const { data, error } = await sb.from("community_comments")
      .insert({ post_id: postId, author_id: me.id, parent_id: parentId, text })
      .select("id, parent_id, created_at").single();
    if (error) return guardError(error.message) ?? failed();
    const who = await people(sb, [me.id]);
    return json({
      comment: {
        id: data.id, parentId: data.parent_id ?? null, author: who.get(me.id), text,
        createdAt: data.created_at, likedByMe: false, mine: true,
      },
    });
  } catch {
    return failed();
  }
}
