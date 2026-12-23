// ============================================================================
//  DIVASYA · Refer and earn: server side
//  Auth for the /api/referral routes (same Bearer pattern as the wallet) and
//  the reads behind the summary. Every write is a Postgres function from
//  migration 027, so each one is a single transaction.
// ============================================================================

import { randomInt } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { GIFT_MAX, GIFT_MIN, istDay } from "./referral-rewards";

export async function referralUser(req: Request, sb: SupabaseClient): Promise<User | null> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  try {
    const { data } = await sb.auth.getUser(token);
    return data.user ?? null;
  } catch {
    return null;
  }
}

export const signInRequired = () => Response.json({ error: "sign_in_required" }, { status: 401 });

/** A fresh gift amount, crypto-strong, inclusive range. */
export function drawGift(): number {
  return randomInt(GIFT_MIN, GIFT_MAX + 1);
}

export async function punyaBalance(sb: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await sb.rpc("punya_balance", { p_user: userId });
  if (error) throw new Error(`punya balance failed: ${error.message}`);
  return Number(data ?? 0);
}

/**
 * Today's gift row, drawn on first sight so the amount under the foil is
 * fixed for the day. Revealing (and crediting) happens only in POST /gift.
 */
export async function todaysGift(sb: SupabaseClient, userId: string): Promise<{ day: string; amount: number; revealed: boolean }> {
  const day = istDay();
  await sb.from("daily_gifts").upsert(
    { user_id: userId, day, amount: drawGift() },
    { onConflict: "user_id,day", ignoreDuplicates: true },
  );
  const { data, error } = await sb.from("daily_gifts")
    .select("amount, revealed_at").eq("user_id", userId).eq("day", day).maybeSingle();
  if (error || !data) throw new Error(`daily gift failed: ${error?.message ?? "missing"}`);
  return { day, amount: Number(data.amount), revealed: !!data.revealed_at };
}
