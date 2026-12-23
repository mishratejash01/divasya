// Reveals today's scratch gift and credits it. One per person per calendar day
// in India. The amount is the server's (drawn once for the day, 5 to 25);
// calling again returns the same amount and credits nothing more.
import { supabaseAdmin } from "@/lib/supabase";
import { drawGift, referralUser, signInRequired } from "@/lib/referral-server";
import { istDay } from "@/lib/referral-rewards";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const me = await referralUser(req, sb);
  if (!me) return signInRequired();

  const day = istDay();
  const { data, error } = await sb.rpc("reveal_daily_gift", { p_user: me.id, p_day: day, p_amount: drawGift() });
  if (error) return Response.json({ ok: false, error: "gift_failed" }, { status: 500 });
  const r = data as { amount: number; fresh: boolean; balance: number };
  return Response.json({ ok: true, day, amount: Number(r.amount), fresh: !!r.fresh, balance: Number(r.balance) });
}
