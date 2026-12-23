// Everything the Refer screen shows, from the server: the friends who joined
// (first names only, never an email or phone), the Punya per friend, the
// Punya balance (the sum of punya_ledger), today's gift and the rewards.
import { supabaseAdmin } from "@/lib/supabase";
import { punyaBalance, referralUser, signInRequired, todaysGift } from "@/lib/referral-server";
import { firstName, PUNYA_PER_FRIEND, REWARDS } from "@/lib/referral-rewards";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const sb = supabaseAdmin();
  const me = await referralUser(req, sb);
  if (!me) return signInRequired();

  try {
    const [{ data: refs }, balance, gift] = await Promise.all([
      sb.from("referrals")
        .select("id, referee_id, status, created_at, punya_awarded")
        .eq("referrer_id", me.id)
        .order("created_at", { ascending: false })
        .limit(100),
      punyaBalance(sb, me.id),
      todaysGift(sb, me.id),
    ]);

    const ids = (refs ?? []).map((r) => r.referee_id as string);
    const names = new Map<string, string | null>();
    if (ids.length) {
      const { data: profs } = await sb.from("profiles").select("id, name").in("id", ids);
      for (const p of profs ?? []) names.set(p.id as string, (p.name as string | null) ?? null);
    }

    const circle = (refs ?? []).map((r) => ({
      id: r.id as string,
      firstName: firstName(names.get(r.referee_id as string)),
      status: r.status as "joined" | "rewarded",
      joinedAt: r.created_at as string,
      punya: r.status === "rewarded" ? Number(r.punya_awarded ?? 0) : null,
    }));

    // every reward today is wallet credit, which can be redeemed again
    const rewards = REWARDS.map((r) => ({ id: r.id, name: r.name, cost: r.cost, art: r.art, redeemed: false }));

    return Response.json({
      circle,
      punyaPerFriend: PUNYA_PER_FRIEND,
      balance,
      gift: { day: gift.day, revealed: gift.revealed, amount: gift.amount },
      rewards,
    });
  } catch {
    return Response.json({ error: "summary_failed" }, { status: 500 });
  }
}
