// Sacred Sites (The Hidden Sacred), served from the backend.
//   GET /api/sacred               every state with its temples' names, places and one-line essences
//   GET /api/sacred?state=<id>    one state in full: intro, temples with their essays and photos, closing thread
import { photosFor } from "@/lib/temple-photos";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

type StateRow = { id: string; name: string; tagline: string | null; tint: string[]; intro: string[]; thread: string[]; sort: number };
type TempleRow = {
  id: string; state_id: string; name: string; place: string | null; essence: string | null;
  body: { h?: string; p?: string }[]; tags: string[]; images: { url: string; credit?: string; license?: string; source?: string }[]; sort: number;
};

export async function GET(req: Request) {
  const stateId = new URL(req.url).searchParams.get("state");
  const sb = supabaseAdmin();
  const cacheHeaders = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };

  if (!stateId) {
    const [{ data: states, error: e1 }, { data: temples, error: e2 }] = await Promise.all([
      sb.from("sacred_states").select("id,name,tagline,tint,sort").order("sort"),
      sb.from("sacred_temples").select("id,state_id,name,place,essence,tags,sort").order("sort"),
    ]);
    if (e1 || e2) return Response.json({ error: "unavailable" }, { status: 503 });
    const byState = new Map<string, TempleRow[]>();
    for (const t of (temples ?? []) as TempleRow[]) byState.set(t.state_id, [...(byState.get(t.state_id) ?? []), t]);
    const out = ((states ?? []) as StateRow[]).map((s) => ({
      id: s.id, name: s.name, tagline: s.tagline ?? "", tint: s.tint,
      temples: (byState.get(s.id) ?? []).map((t) => ({ id: t.id, name: t.name, place: t.place ?? "", essence: t.essence ?? "", tags: t.tags ?? [] })),
    }));
    return Response.json({ states: out }, { headers: cacheHeaders });
  }

  const [{ data: s, error: e1 }, { data: temples, error: e2 }] = await Promise.all([
    sb.from("sacred_states").select("*").eq("id", stateId).maybeSingle(),
    sb.from("sacred_temples").select("*").eq("state_id", stateId).order("sort"),
  ]);
  if (e1 || e2) return Response.json({ error: "unavailable" }, { status: 503 });
  if (!s) return Response.json({ error: "not found" }, { status: 404 });
  const st = s as StateRow;
  return Response.json({
    id: st.id, name: st.name, tagline: st.tagline ?? "", intro: st.intro ?? [], thread: st.thread ?? [],
    temples: ((temples ?? []) as TempleRow[]).map((t) => ({
      id: t.id, name: t.name, place: t.place ?? "", essence: t.essence ?? "", tags: t.tags ?? [], body: t.body ?? [], images: photosFor(t.id, t.images),
    })),
  }, { headers: cacheHeaders });
}
