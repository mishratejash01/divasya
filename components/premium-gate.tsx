"use client";

import { useState, type ReactNode } from "react";
import { Iconify } from "./iconify";
import { useApp } from "./app-context";
import { buyPremium, usePremiumAccess } from "@/lib/premium-client";
import { feel } from "@/lib/feel";
import type { PremiumId } from "@/lib/premium";

/**
 * Wraps a premium feature. Unpriced (how everything ships): renders the
 * children, nothing else. Priced and not owned: a lock card with the price
 * on web and Android; nothing at all on iPhone (App Store rule 3.1.1 — the
 * same treatment digital store items get). Owned: the children.
 */
export function PremiumGate({
  product,
  children,
  compact = false,
}: {
  product: PremiumId;
  children: ReactNode;
  /** a one-line lock instead of the full card, for sections inside a page */
  compact?: boolean;
}) {
  const a = usePremiumAccess(product);
  if (!a.visible) return null;
  if (!a.locked) return <>{children}</>;
  return <PremiumLock product={product} compact={compact} />;
}

export function PremiumLock({ product, compact }: { product: PremiumId; compact?: boolean }) {
  const { user, go, profile, haptic } = useApp();
  const a = usePremiumAccess(product);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!a.visible || !a.locked || a.price == null) return null;

  async function unlock() {
    setErr(null);
    if (!user) { go("signin"); return; }
    haptic(10);
    setBusy(true);
    try {
      await buyPremium(product, profile?.name);
    } catch (e) {
      feel("error");
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={compact ? "rounded-2xl p-3.5" : "rounded-2xl p-5 text-center"}
      style={{ background: "var(--surface-2)", border: "1px solid var(--line-card)" }}
    >
      <div className={compact ? "flex items-center gap-3" : ""}>
        <Iconify
          icon="solar:lock-keyhole-minimalistic-bold-duotone"
          width={compact ? 26 : 34}
          height={compact ? 26 : 34}
          className={compact ? "shrink-0 text-[#1C1C1E]" : "mx-auto text-[#1C1C1E]"}
        />
        <div className={compact ? "min-w-0 flex-1" : "mt-2"}>
          <div className="font-display text-[15px] text-ink">{a.product?.title ?? "Premium"}</div>
          {a.product?.description && (
            <p className="mt-1 text-[12px] leading-snug text-ink">{a.product.description}</p>
          )}
        </div>
      </div>
      <button
        onClick={unlock}
        disabled={busy}
        className={(compact ? "mt-3 w-full" : "mt-4 w-full") + " rounded-full py-3 text-[13.5px] font-medium text-white bg-[#5B2EA6] disabled:opacity-60"}
      >
        {busy ? "Opening payment…" : user ? `Unlock for ₹${a.price.toLocaleString("en-IN")}` : "Sign in to unlock"}
      </button>
      {err && <p className="mt-2 text-[11.5px] text-[var(--avoid)]">{err}</p>}
    </div>
  );
}
