// ============================================================================
//  DIVASYA · Community: server side
//  Auth for /api/community/* (the same Bearer pattern as the wallet and
//  referrals), who the viewer has blocked, and turning post rows into what
//  the screen shows: names (first name and deity only, never an email or
//  phone), likedByMe, repostedByMe, one liker's first name, and the first
//  comment. Never a number.
// ============================================================================

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { displayName, type CommentRow, type FeedPost, type Person, type Topic } from "./community";

export async function viewer(req: Request, sb: SupabaseClient): Promise<User | null> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  try {
    const { data } = await sb.auth.getUser(token);
    return data.user ?? null;
  } catch {
    return null;
  }
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const signInRequired = () => json({ error: "sign_in_required" }, 401);
export const bad = (error: string, status = 400) => json({ error }, status);
export const failed = () => json({ error: "unavailable" }, 500);

export async function readBody(req: Request): Promise<unknown> {
  try { return await req.json(); } catch { return null; }
}

/** A database error raised by one of the 028 guards, as an API answer. */
export function guardError(message: string | undefined): Response | null {
  const m = message ?? "";
  if (m.includes("community_rate_limit")) return bad("rate_limited", 429);
  if (m.includes("community_bad_image")) return bad("bad_images");
  if (m.includes("community_bad_parent")) return bad("bad_parent");
  return null;
}

/** Everyone the viewer must not see: people they blocked and people who blocked them. */
export async function hiddenPeople(sb: SupabaseClient, me: string | null): Promise<string[]> {
  if (!me) return [];
  const [a, b] = await Promise.all([
    sb.from("community_blocks").select("blocked_id").eq("blocker_id", me),
    sb.from("community_blocks").select("blocker_id").eq("blocked_id", me),
  ]);
  if (a.error) throw new Error(a.error.message);
  const ids = new Set<string>();
  for (const r of a.data ?? []) ids.add(r.blocked_id as string);
  for (const r of b.data ?? []) ids.add(r.blocker_id as string);
  return [...ids];
}

/** Posts the viewer reported: they never come back into that viewer's feed. */
export async function reportedPosts(sb: SupabaseClient, me: string | null): Promise<string[]> {
  if (!me) return [];
  const { data } = await sb.from("community_reports").select("post_id").eq("reporter_id", me).not("post_id", "is", null).limit(1000);
  return (data ?? []).map((r) => r.post_id as string);
}

/** People the viewer might know: whoever they invited or were invited by. */
async function knownPeople(sb: SupabaseClient, me: string | null): Promise<string[]> {
  if (!me) return [];
  try {
    const { data } = await sb.from("referrals").select("referrer_id, referee_id")
      .or(`referrer_id.eq.${me},referee_id.eq.${me}`).limit(200);
    return (data ?? []).map((r) => (r.referrer_id === me ? r.referee_id : r.referrer_id) as string);
  } catch {
    return [];
  }
}

/** A PostgREST "in" list. Ids are validated uuids, so no quoting is needed. */
export const inList = (ids: string[]) => `(${ids.join(",")})`;

export async function people(sb: SupabaseClient, ids: string[]): Promise<Map<string, Person>> {
  const out = new Map<string, Person>();
  const uniq = [...new Set(ids)].filter(Boolean);
  if (!uniq.length) return out;
  const { data } = await sb.from("profiles").select("id, name, deity_id").in("id", uniq);
  for (const p of data ?? []) {
    out.set(p.id as string, { id: p.id as string, name: displayName(p.name as string | null), deity: (p.deity_id as string | null) ?? "ganesha" });
  }
  for (const id of uniq) if (!out.has(id)) out.set(id, { id, name: "Devotee", deity: "ganesha" });
  return out;
}

export type PostRow = { id: string; author_id: string; text: string; topic: string; images: string[] | null; created_at: string };
export const POST_COLS = "id, author_id, text, topic, images, created_at";

/** Post rows into FeedPosts for this viewer. Order is kept. */
export async function hydratePosts(sb: SupabaseClient, me: string | null, rows: PostRow[], hide: string[], extraPeople: string[] = []): Promise<FeedPost[]> {
  if (!rows.length) return [];
  const ids = [...new Set(rows.map((r) => r.id))];
  const [likePeek, mineLikes, mineReposts, commentPeek] = await Promise.all([
    // one liker to name: someone the viewer might know first, else the latest
    knownPeople(sb, me).then((known) =>
      sb.rpc("community_like_peek", { p_posts: ids, p_viewer: me, p_known: known, p_hide: hide })),
    me ? sb.from("community_likes").select("post_id").eq("user_id", me).in("post_id", ids) : Promise.resolve({ data: [] as { post_id: string }[] }),
    me ? sb.from("community_reposts").select("post_id").eq("user_id", me).in("post_id", ids) : Promise.resolve({ data: [] as { post_id: string }[] }),
    sb.rpc("community_comment_peek", { p_posts: ids, p_hide: hide }),
  ]);
  if (likePeek.error) throw new Error(likePeek.error.message);
  const likes = (likePeek.data ?? []) as { post_id: string; liker_id: string | null; more: boolean }[];
  const comments = (commentPeek.data ?? []) as { post_id: string; author_id: string; text: string; more: boolean }[];

  const liked = new Set((mineLikes.data ?? []).map((r) => r.post_id as string));
  const reposted = new Set((mineReposts.data ?? []).map((r) => r.post_id as string));
  const likeBy = new Map(likes.map((l) => [l.post_id, l]));
  const cBy = new Map(comments.map((c) => [c.post_id, c]));

  const who = await people(sb, [
    ...rows.map((r) => r.author_id),
    ...likes.map((l) => l.liker_id ?? ""),
    ...comments.map((c) => c.author_id),
    ...extraPeople,
  ]);

  return rows.map((r) => {
    const l = likeBy.get(r.id);
    const c = cBy.get(r.id);
    return {
      id: r.id,
      author: who.get(r.author_id)!,
      text: r.text ?? "",
      topic: r.topic as Topic,
      images: (r.images ?? []).slice(0, 4),
      createdAt: r.created_at,
      likedByMe: liked.has(r.id),
      repostedByMe: reposted.has(r.id),
      likedBy: l?.liker_id ? who.get(l.liker_id)?.name ?? null : null,
      hasMoreLikes: !!l?.more,
      firstComment: c ? { name: who.get(c.author_id)?.name ?? "Devotee", text: c.text.slice(0, 280) } : null,
      hasMoreComments: !!c?.more,
      mine: !!me && r.author_id === me,
    };
  });
}

/** A post the viewer may see and act on, or null. */
export async function visiblePost(sb: SupabaseClient, me: string | null, postId: string): Promise<PostRow | null> {
  const { data, error } = await sb.from("community_posts").select(POST_COLS).eq("id", postId).eq("hidden", false).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  if (me && data.author_id !== me) {
    const hide = await hiddenPeople(sb, me);
    if (hide.includes(data.author_id as string)) return null;
  }
  return data as PostRow;
}

export async function commentsFor(sb: SupabaseClient, me: string | null, postId: string): Promise<CommentRow[]> {
  const hide = await hiddenPeople(sb, me);
  let q = sb.from("community_comments").select("id, parent_id, author_id, text, created_at")
    .eq("post_id", postId).eq("hidden", false).order("created_at", { ascending: true }).limit(300);
  if (hide.length) q = q.not("author_id", "in", inList(hide));
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const ids = rows.map((r) => r.id as string);
  const [who, mine] = await Promise.all([
    people(sb, rows.map((r) => r.author_id as string)),
    me && ids.length
      ? sb.from("community_comment_likes").select("comment_id").eq("user_id", me).in("comment_id", ids)
      : Promise.resolve({ data: [] as { comment_id: string }[] }),
  ]);
  const liked = new Set((mine.data ?? []).map((r) => r.comment_id as string));
  const top = new Set(rows.filter((r) => !r.parent_id).map((r) => r.id as string));
  return rows
    // a reply whose comment is hidden or blocked goes with it
    .filter((r) => !r.parent_id || top.has(r.parent_id as string))
    .map((r) => ({
      id: r.id as string,
      parentId: (r.parent_id as string | null) ?? null,
      author: who.get(r.author_id as string)!,
      text: r.text as string,
      createdAt: r.created_at as string,
      likedByMe: liked.has(r.id as string),
      mine: !!me && r.author_id === me,
    }));
}
