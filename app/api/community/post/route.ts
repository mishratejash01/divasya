// One post. GET ?id= reads it (for a shared ?post= link and the detail page),
// POST writes a new one (text, topic, up to four photos already uploaded to
// the person's own folder in the 'community' bucket; at most 10 a day), and
// DELETE { id } removes your own post and its photos.
import { supabaseAdmin } from "@/lib/supabase";
import { BUCKET, POSTS_PER_DAY, isId, validatePost } from "@/lib/community";
import {
  POST_COLS, bad, failed, guardError, hiddenPeople, hydratePosts, json, readBody, signInRequired, viewer, visiblePost, type PostRow,
} from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!isId(id)) return bad("bad_post");
  const sb = supabaseAdmin();
  try {
    const me = (await viewer(req, sb))?.id ?? null;
    const row = await visiblePost(sb, me, id);
    if (!row) return bad("not_found", 404);
    const hide = await hiddenPeople(sb, me);
    const [post] = await hydratePosts(sb, me, [row], hide);
    return json({ post });
  } catch {
    return failed();
  }
}

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const v = validatePost(await readBody(req), process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", me.id);
  if (!v.ok) return bad(v.error);

  try {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await sb.from("community_posts").select("id", { count: "exact", head: true })
      .eq("author_id", me.id).gte("created_at", since);
    if ((count ?? 0) >= POSTS_PER_DAY) return bad("rate_limited", 429);

    const { data, error } = await sb.from("community_posts")
      .insert({ author_id: me.id, text: v.value.text, topic: v.value.topic, images: v.value.images })
      .select(POST_COLS).single();
    if (error) return guardError(error.message) ?? failed();
    const [post] = await hydratePosts(sb, me.id, [data as PostRow], []);
    return json({ post });
  } catch {
    return failed();
  }
}

export async function DELETE(req: Request) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { id?: unknown } | null;
  if (!isId(body?.id)) return bad("bad_post");

  try {
    const { data, error } = await sb.from("community_posts").delete()
      .eq("id", body.id).eq("author_id", me.id).select("images").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return bad("not_found", 404);
    // the photos go too (best effort: the post is already gone)
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const paths = ((data.images as string[] | null) ?? [])
      .map((u) => (u.includes(marker) ? u.slice(u.indexOf(marker) + marker.length) : ""))
      .filter((p) => p.startsWith(`${me.id}/`));
    if (paths.length) await sb.storage.from(BUCKET).remove(paths).catch(() => null);
    return json({ ok: true });
  } catch {
    return failed();
  }
}
