// The Community feed: posts and reposts mixed by time, newest first, one page
// at a time (cursor = the time of the last item). Readable signed out; signed
// in it leaves out hidden posts, anyone the viewer blocked (or who blocked
// them) and posts the viewer reported. Filter by topic, or "photos".
import { supabaseAdmin } from "@/lib/supabase";
import { FEED_PAGE, isFilter, type FeedItem } from "@/lib/community";
import { POST_COLS, bad, failed, hiddenPeople, hydratePosts, inList, json, people, reportedPosts, viewer, type PostRow } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

type RepostRow = { user_id: string; post_id: string; thought: string | null; created_at: string; community_posts: PostRow | PostRow[] };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const filter = url.searchParams.get("topic") ?? "all";
  if (!isFilter(filter)) return bad("bad_topic");
  const cursorRaw = url.searchParams.get("cursor");
  const cursor = cursorRaw && Number.isFinite(Date.parse(cursorRaw)) ? new Date(cursorRaw).toISOString() : null;
  if (cursorRaw && !cursor) return bad("bad_cursor");

  const sb = supabaseAdmin();
  try {
    const me = (await viewer(req, sb))?.id ?? null;
    const [hide, reported] = await Promise.all([hiddenPeople(sb, me), reportedPosts(sb, me)]);

    let pq = sb.from("community_posts").select(POST_COLS).eq("hidden", false)
      .order("created_at", { ascending: false }).limit(FEED_PAGE);
    let rq = sb.from("community_reposts")
      .select(`user_id, post_id, thought, created_at, community_posts!inner(${POST_COLS})`)
      .eq("community_posts.hidden", false)
      .order("created_at", { ascending: false }).limit(FEED_PAGE);
    if (filter === "photos") { pq = pq.eq("has_images", true); rq = rq.eq("community_posts.has_images", true); }
    else if (filter !== "all") { pq = pq.eq("topic", filter); rq = rq.eq("community_posts.topic", filter); }
    if (cursor) { pq = pq.lt("created_at", cursor); rq = rq.lt("created_at", cursor); }
    if (hide.length) {
      pq = pq.not("author_id", "in", inList(hide));
      rq = rq.not("user_id", "in", inList(hide)).not("community_posts.author_id", "in", inList(hide));
    }
    if (reported.length) { pq = pq.not("id", "in", inList(reported)); rq = rq.not("post_id", "in", inList(reported)); }

    const [p, r] = await Promise.all([pq, rq]);
    if (p.error) throw new Error(p.error.message);
    if (r.error) throw new Error(r.error.message);
    const posts = (p.data ?? []) as PostRow[];
    const reposts = ((r.data ?? []) as unknown as RepostRow[])
      .map((x) => ({ ...x, post: Array.isArray(x.community_posts) ? x.community_posts[0] : x.community_posts }))
      .filter((x) => !!x.post);

    type Raw = { key: string; at: string; post: PostRow; repost: RepostRow | null };
    const merged: Raw[] = [
      ...posts.map((row) => ({ key: row.id, at: row.created_at, post: row, repost: null })),
      ...reposts.map((x) => ({ key: `r:${x.user_id}:${x.post_id}`, at: x.created_at, post: x.post, repost: x })),
    ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, FEED_PAGE);

    const more = posts.length === FEED_PAGE || reposts.length === FEED_PAGE;
    const uniqRows = [...new Map(merged.map((m) => [m.post.id, m.post])).values()];
    const [hydrated, reposters] = await Promise.all([
      hydratePosts(sb, me, uniqRows, hide),
      people(sb, merged.filter((m) => m.repost).map((m) => m.repost!.user_id)),
    ]);
    const byId = new Map(hydrated.map((h) => [h.id, h]));

    const items: FeedItem[] = merged.map((m) => ({
      key: m.key,
      at: m.at,
      post: byId.get(m.post.id)!,
      repost: m.repost ? { by: reposters.get(m.repost.user_id)!, thought: m.repost.thought ?? null } : null,
    }));
    return json({ items, next: more && merged.length ? merged[merged.length - 1].at : null });
  } catch {
    return failed();
  }
}
