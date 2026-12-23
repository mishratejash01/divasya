// Spends Punya on a reward from the catalog in lib/referral-rewards.ts. The
// client names only the reward; its cost and what it grants come from the
// catalog. redeem_reward checks the balance, deducts and credits the wallet in
// one locked transaction, so a double tap can never overspend.
import { supabaseAdmin } from "@/lib/supabase";
import { referralUser, signInRequired } from "@/lib/referral-server";
import { findReward } from "@/lib/referral-rewards";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await referralUser(req, sb);
  if (!me) return signInRequired();

  const body = (await req.json().catch(() => ({}))) as { rewardId?: unknown };
  const reward = findReward(body.rewardId);
  if (!reward) return Response.json({ ok: false, error: "unknown_reward" }, { status: 400 });

  const { data, error } = await sb.rpc("redeem_reward", {
    p_user: me.id, p_reward_id: reward.id, p_cost: reward.cost,
    p_wallet_rupees: reward.walletRupees, p_note: reward.note,
  });
  if (error) {
    const insufficient = error.message.includes("punya_insufficient");
    return Response.json({ ok: false, error: insufficient ? "insufficient" : "redeem_failed" }, { status: insufficient ? 409 : 500 });
  }
  const r = data as { ok: boolean; error?: string; balance?: number; redemption_id?: string };
  if (!r?.ok) return Response.json({ ok: false, error: r?.error ?? "redeem_failed", balance: r?.balance }, { status: 409 });
  return Response.json({ ok: true, rewardId: reward.id, walletRupees: reward.walletRupees, balance: Number(r.balance ?? 0) });
}
