// A person's mini profile: GET ?id= gives their first name and deity, their
// latest posts and their latest reposts (with the thought they added).
import { supabaseAdmin } from "@/lib/supabase";
import { isId } from "@/lib/community";
import {
  POST_COLS, bad, failed, hiddenPeople, hydratePosts, inList, json, people, viewer, type PostRow,
} from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

const LIMIT = 30;
type RepostRow = { post_id: string; thought: string | null; created_at: string; community_posts: PostRow | PostRow[] };

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!isId(id)) return bad("bad_user");
  const sb = supabaseAdmin();
  try {
    const me = (await viewer(req, sb))?.id ?? null;
    const hide = await hiddenPeople(sb, me);
    if (hide.includes(id)) return bad("not_found", 404);

    let rq = sb.from("community_reposts")
      .select(`post_id, thought, created_at, community_posts!inner(${POST_COLS})`)
      .eq("user_id", id).eq("community_posts.hidden", false)
      .order("created_at", { ascending: false }).limit(LIMIT);
    if (hide.length) rq = rq.not("community_posts.author_id", "in", inList(hide));
    const [p, r, who] = await Promise.all([
      sb.from("community_posts").select(POST_COLS).eq("author_id", id).eq("hidden", false)
        .order("created_at", { ascending: false }).limit(LIMIT),
      rq,
      people(sb, [id]),
    ]);
    if (p.error) throw new Error(p.error.message);
    if (r.error) throw new Error(r.error.message);

    const reps = ((r.data ?? []) as unknown as RepostRow[])
      .map((x) => ({ ...x, post: Array.isArray(x.community_posts) ? x.community_posts[0] : x.community_posts }))
      .filter((x) => !!x.post);
    const rows = [...new Map([...(p.data ?? []) as PostRow[], ...reps.map((x) => x.post)].map((row) => [row.id, row])).values()];
    const hydrated = await hydratePosts(sb, me, rows, hide);
    const byId = new Map(hydrated.map((h) => [h.id, h]));

    return json({
      person: who.get(id),
      posts: ((p.data ?? []) as PostRow[]).map((row) => byId.get(row.id)!),
      reposts: reps.map((x) => ({ post: byId.get(x.post.id)!, thought: x.thought ?? null, at: x.created_at })),
    });
  } catch {
    return failed();
  }
}
