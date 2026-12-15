// Starts a premium purchase: the purchase row exists before any money moves,
// then Razorpay opens for exactly the product's price, read from the database
// (never from the client). Unlocking happens only in verify/webhook once the
// payment is real.
import { supabaseAdmin } from "@/lib/supabase";
import { rzpConfigured, rzpKeyId, createRazorpayOrder } from "@/lib/razorpay";
import { isPriced } from "@/lib/premium";
import { loadProduct, userFromRequest, hasPurchased } from "@/lib/premium-server";
import crypto from "crypto";

export const runtime = "nodejs";
export const maxDuration = 30;

function newPremiumNo(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `DVP-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${crypto.randomInt(10000, 99999)}`;
}

export async function POST(req: Request) {
  const sb = supabaseAdmin();
  const user = await userFromRequest(req, sb);
  if (!user) return Response.json({ error: "sign_in_required" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { product?: string };
  const productId = String(body.product ?? "");
  const product = await loadProduct(sb, productId);
  if (!product) return Response.json({ error: "unknown_product" }, { status: 404 });
  if (!isPriced(product)) return Response.json({ error: "free_product" }, { status: 409 });
  if (await hasPurchased(sb, user.id, productId)) return Response.json({ error: "already_owned" }, { status: 409 });
  if (!rzpConfigured()) return Response.json({ error: "payment_not_configured" }, { status: 503 });

  const orderNo = newPremiumNo();
  const amount = product.price_inr;
  const { data: row, error } = await sb
    .from("premium_purchases")
    .insert({ user_id: user.id, product_id: productId, order_no: orderNo, amount })
    .select("id")
    .single();
  if (error || !row) return Response.json({ error: "purchase_failed" }, { status: 500 });

  try {
    const rzp = await createRazorpayOrder(amount, orderNo, {
      premium: "1", product: productId, order_no: orderNo, user_id: user.id,
    });
    await sb.from("premium_purchases").update({ rzp_order_id: rzp.id }).eq("id", row.id);
    return Response.json({
      orderNo, amount, currency: "INR", rzpOrderId: rzp.id, keyId: rzpKeyId(), title: product.title,
    });
  } catch (e) {
    await sb.from("premium_purchases").update({ status: "failed" }).eq("id", row.id);
    return Response.json({ error: "gateway_error", detail: (e as Error).message }, { status: 502 });
  }
}
