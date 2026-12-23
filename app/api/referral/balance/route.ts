// The person's server Punya balance (the sum of punya_ledger), on its own, so
// the app can show the full Punya everywhere without loading the Refer summary.
import { supabaseAdmin } from "@/lib/supabase";
import { punyaBalance, referralUser, signInRequired } from "@/lib/referral-server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const sb = supabaseAdmin();
  const me = await referralUser(req, sb);
  if (!me) return signInRequired();
  try {
    return Response.json({ balance: await punyaBalance(sb, me.id) });
  } catch {
    return Response.json({ error: "balance_failed" }, { status: 500 });
  }
}
