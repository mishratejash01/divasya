// Confirms a premium purchase the moment checkout returns. The webhook stands
// behind it; both settle through the same idempotent settlePurchase.
import { supabaseAdmin } from "@/lib/supabase";
import { verifyCheckoutSignature, fetchPayment } from "@/lib/razorpay";
import { settlePurchase, PURCHASE_COLS, type PurchaseRow } from "@/lib/premium-server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    (await req.json().catch(() => ({}))) as Record<string, string>;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature)
    return Response.json({ ok: false, error: "missing_fields" }, { status: 400 });
  if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature))
    return Response.json({ ok: false, error: "bad_signature" }, { status: 400 });

  const sb = supabaseAdmin();
  const { data } = await sb.from("premium_purchases").select(PURCHASE_COLS)
    .eq("rzp_order_id", razorpay_order_id).maybeSingle();
  const purchase = data as PurchaseRow | null;
  if (!purchase) return Response.json({ ok: false, error: "unknown_purchase" }, { status: 404 });

  const pay = await fetchPayment(razorpay_payment_id);
  if (pay && Number(pay.amount ?? 0) !== purchase.amount * 100)
    return Response.json({ ok: false, error: "amount_mismatch" }, { status: 400 });

  await settlePurchase(sb, purchase, razorpay_payment_id);
  return Response.json({ ok: true, product: purchase.product_id, orderNo: purchase.order_no });
}
