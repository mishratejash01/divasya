// Block or unblock a person: POST { userId } / DELETE { userId }. Blocked
// people and the viewer no longer see each other's posts or comments.
import { supabaseAdmin } from "@/lib/supabase";
import { isId } from "@/lib/community";
import { bad, failed, json, readBody, signInRequired, viewer } from "@/lib/community-server";

export const runtime = "nodejs";
export const maxDuration = 30;

async function handle(req: Request, on: boolean) {
  const sb = supabaseAdmin();
  const me = await viewer(req, sb);
  if (!me) return signInRequired();
  const body = (await readBody(req)) as { userId?: unknown } | null;
  if (!isId(body?.userId)) return bad("bad_user");
  if (body.userId === me.id) return bad("self");
  try {
    const { error } = on
      ? await sb.from("community_blocks")
          .upsert({ blocker_id: me.id, blocked_id: body.userId }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true })
      : await sb.from("community_blocks").delete().eq("blocker_id", me.id).eq("blocked_id", body.userId);
    if (error) throw new Error(error.message);
    return json({ ok: true, blocked: on });
  } catch {
    return failed();
  }
}

export const POST = (req: Request) => handle(req, true);
export const DELETE = (req: Request) => handle(req, false);
