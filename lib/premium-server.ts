// ============================================================================
//  DIVASYA · Premium — server side
//  Entitlement checks for the APIs behind premium features, and the one
//  idempotent settle used by both the checkout verify and the webhook. When a
//  product has no price (how everything ships) every check passes, so the
//  APIs behave exactly as free endpoints until a price is set.
// ============================================================================

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabase";
import { isPriced, type PremiumProduct } from "./premium";

export async function userFromRequest(req: Request, sb: SupabaseClient = supabaseAdmin()): Promise<User | null> {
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

export async function loadProduct(sb: SupabaseClient, id: string): Promise<PremiumProduct | undefined> {
  const { data } = await sb
    .from("premium_products")
    .select("id, title, description, price_inr, active, sort")
    .eq("id", id)
    .maybeSingle();
  return (data as PremiumProduct | null) ?? undefined;
}

export async function hasPurchased(sb: SupabaseClient, userId: string, productId: string): Promise<boolean> {
  const { data } = await sb
    .from("premium_purchases")
    .select("id")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .eq("status", "paid")
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export type Gate = { ok: true; user: User | null } | { ok: false; response: Response };

/**
 * Guard a premium API. Free (unpriced) products pass for anyone. Priced ones
 * need a signed-in user who has bought the product: 401 without a session,
 * 402 without the purchase. A lookup failure fails open only while unpriced.
 */
export async function requirePremium(req: Request, productId: string): Promise<Gate> {
  const sb = supabaseAdmin();
  let product: PremiumProduct | undefined;
  try {
    product = await loadProduct(sb, productId);
  } catch {
    product = undefined;
  }
  const user = await userFromRequest(req, sb);
  if (!isPriced(product)) return { ok: true, user };
  if (!user) {
    return { ok: false, response: Response.json({ error: "sign_in_required", product: productId }, { status: 401 }) };
  }
  if (!(await hasPurchased(sb, user.id, productId))) {
    return {
      ok: false,
      response: Response.json({ error: "premium_required", product: productId, price: product.price_inr }, { status: 402 }),
    };
  }
  return { ok: true, user };
}

export interface PurchaseRow { id: string; user_id: string; product_id: string; order_no: string; amount: number; status: string }

/** Mark a purchase paid exactly once, however many confirmations arrive. */
export async function settlePurchase(sb: SupabaseClient, p: PurchaseRow, paymentId: string): Promise<void> {
  if (p.status === "paid") return;
  await sb
    .from("premium_purchases")
    .update({ status: "paid", rzp_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("id", p.id)
    .neq("status", "paid");
}

export const PURCHASE_COLS = "id, user_id, product_id, order_no, amount, status";
