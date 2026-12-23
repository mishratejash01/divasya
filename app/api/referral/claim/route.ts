// Records that a new user joined with someone's invite link, and credits both
// of them. Called once by the app right after onboarding. Every rule (real
// referrer, not self, referred only once, account under 7 days old, no mutual
// pair) is checked inside claim_referral, in the same transaction as the
// credits, so a retry or a race can never pay twice.
import { supabaseAdmin } from "@/lib/supabase";
import { referralUser, signInRequired } from "@/lib/referral-server";
import { isUserId, PUNYA_PER_FRIEND, PUNYA_WELCOME } from "@/lib/referral-rewards";

export const runtime = "nodejs";
export const maxDuration = 30;

const STATUS: Record<string, number> = {
  self_referral: 400, unknown_referrer: 404, unknown_referee: 404,
  not_new: 409, mutual: 409, already_referred: 409,
};

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await referralUser(req, sb);
  if (!me) return signInRequired();

  const body = (await req.json().catch(() => ({}))) as { ref?: unknown };
  if (!isUserId(body.ref)) return Response.json({ ok: false, error: "bad_ref" }, { status: 400 });
  if (body.ref === me.id) return Response.json({ ok: false, error: "self_referral" }, { status: 400 });

  const { data, error } = await sb.rpc("claim_referral", {
    p_referrer: body.ref, p_referee: me.id,
    p_referrer_punya: PUNYA_PER_FRIEND, p_welcome_punya: PUNYA_WELCOME,
  });
  if (error) return Response.json({ ok: false, error: "claim_failed" }, { status: 500 });
  const r = data as { ok: boolean; error?: string; welcome?: number };
  if (!r?.ok) {
    const code = r?.error ?? "claim_failed";
    return Response.json({ ok: false, error: code }, { status: STATUS[code] ?? 400 });
  }
  return Response.json({ ok: true, welcome: Number(r.welcome ?? 0) });
}
