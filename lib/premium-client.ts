"use client";

// ============================================================================
//  DIVASYA · Premium — client state and purchase flow
//
//  One small store holds the products (public read) and the signed-in
//  person's paid product ids. It loads once per session and again after a
//  purchase or a sign-in change. Everything that asks "may this show / is it
//  locked" goes through accessFor() in lib/premium.ts, so the rule lives in
//  one tested place.
// ============================================================================

import { feel, showPaymentSuccess } from "./feel";
import { useEffect, useSyncExternalStore } from "react";
import { supabaseBrowser } from "./supabase";
import { isIosApp } from "./platform";
import { accessFor, type Access, type PremiumId, type PremiumProduct } from "./premium";

type Snapshot = { loaded: boolean; products: Record<string, PremiumProduct>; owned: string[] };

let snap: Snapshot = { loaded: false, products: {}, owned: [] };
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function emit(next: Snapshot) {
  snap = next;
  listeners.forEach((l) => l());
}

export function loadPremium(force = false): Promise<void> {
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const sb = supabaseBrowser();
      const { data: products } = await sb
        .from("premium_products")
        .select("id, title, description, price_inr, active, sort");
      const { data: s } = await sb.auth.getSession();
      let owned: string[] = [];
      if (s.session?.user) {
        const { data: rows } = await sb
          .from("premium_purchases")
          .select("product_id")
          .eq("status", "paid");
        owned = (rows ?? []).map((r: { product_id: string }) => r.product_id);
      }
      const map: Record<string, PremiumProduct> = {};
      (products ?? []).forEach((p: PremiumProduct) => { map[p.id] = p; });
      emit({ loaded: true, products: map, owned });
    } catch {
      // unreachable backend: everything stays free (the server re-checks
      // entitlement on every premium API, so this cannot leak a paid feature)
      emit({ ...snap, loaded: true });
    }
  })();
  return inflight;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePremiumSnapshot(): Snapshot {
  const s = useSyncExternalStore(subscribe, () => snap, () => snap);
  useEffect(() => { if (!s.loaded) loadPremium(); }, [s.loaded]);
  return s;
}

/** Sync read for code that cannot use hooks (nav filtering). */
export function premiumAccessNow(id: PremiumId): Access {
  return accessFor(snap.products[id], { ios: isIosApp(), purchased: snap.owned.includes(id) });
}

/** Screens that are a premium product as a whole — hidden on iPhone once priced. */
export const SCREEN_PRODUCT: Partial<Record<string, PremiumId>> = {
  muhurta: "muhurta",
  matching: "matching",
};

export function screenHiddenByPremium(screen: string): boolean {
  const id = SCREEN_PRODUCT[screen];
  return !!id && !premiumAccessNow(id).visible;
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * Buy a product. Resolves true once paid and unlocked; throws an Error whose
 * message is ready to show. Never called on iPhone (the button is not shown).
 */
export async function buyPremium(id: PremiumId, name?: string | null): Promise<boolean> {
  const { data: s } = await supabaseBrowser().auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error("Please sign in first.");
  const r = await fetch("/api/premium/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ product: id }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (d.error === "already_owned" || d.error === "free_product") { await loadPremium(true); return true; }
    throw new Error(d.error === "payment_not_configured"
      ? "Payment is being switched on. Try again shortly."
      : "The purchase could not start. Nothing was charged.");
  }
  if (!(await loadRazorpay())) throw new Error("Payment window could not load. Check your connection.");
  const RZP = (window as unknown as { Razorpay: new (o: unknown) => { open: () => void; on?: (ev: string, f: () => void) => void } }).Razorpay;
  return new Promise<boolean>((resolve, reject) => {
    const rzp = new RZP({
      key: d.keyId,
      amount: d.amount * 100,
      currency: d.currency,
      name: "Divasya",
      description: `${d.title} · ${d.orderNo}`,
      order_id: d.rzpOrderId,
      prefill: { name: name ?? "" },
      theme: { color: "#F26B0F" },
      modal: { ondismiss: () => resolve(false) },
      handler: async (res: Record<string, string>) => {
        const v = await fetch("/api/premium/verify", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(res),
        }).then((x) => x.json()).catch(() => ({ ok: false }));
        await loadPremium(true);
        if (v.ok) {
          showPaymentSuccess({ amount: Number(d.amount) || 0, title: d.title });
          resolve(true);
        } else {
          feel("warning");
          reject(new Error("Payment received; unlocking takes a minute. Reopen this page shortly."));
        }
      },
    });
    rzp.on?.("payment.failed", () => feel("error"));
    rzp.open();
  });
}

/** Access for one product on this platform, kept live. */
export function usePremiumAccess(id: PremiumId): Access & { loaded: boolean; product?: PremiumProduct } {
  const s = usePremiumSnapshot();
  const a = accessFor(s.products[id], { ios: isIosApp(), purchased: s.owned.includes(id) });
  return { ...a, loaded: s.loaded, product: s.products[id] };
}

/** Headers carrying the session, for calls to premium APIs. */
export async function authHeaders(): Promise<Record<string, string>> {
  try {
    const { data: s } = await supabaseBrowser().auth.getSession();
    const t = s.session?.access_token;
    return t ? { Authorization: `Bearer ${t}` } : {};
  } catch {
    return {};
  }
}
