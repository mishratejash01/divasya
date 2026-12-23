// ============================================================================
//  DIVASYA · Premium — the access rule (pure, shared by client and server)
//
//  Products live in Supabase (premium_products). A product with no price is
//  free for everyone; that is how every product ships, so premium stays off
//  until a price is set in the table. Once priced:
//    · web and Android: the feature shows with a lock and the price
//    · iPhone app: hidden. The App Store forbids selling digital goods outside
//      Apple's in-app purchase (guideline 3.1.1) — the same reason digital
//      store items and wallet top-ups are hidden there (see lib/platform.ts).
//      An account that already owns it keeps it everywhere.
// ============================================================================

export type PremiumId = "kundli_report" | "kundli_complete" | "transits_detailed" | "muhurta" | "matching";
export const PREMIUM_IDS: PremiumId[] = ["kundli_report", "kundli_complete", "transits_detailed", "muhurta", "matching"];

export interface PremiumProduct {
  id: PremiumId | string;
  title: string;
  description: string | null;
  price_inr: number | null;
  active: boolean;
  sort: number;
}

export interface Access {
  /** may the feature appear at all on this platform */
  visible: boolean;
  /** shown, but behind a purchase */
  locked: boolean;
  /** rupees, when priced */
  price: number | null;
}

export function isPriced(p: PremiumProduct | undefined): p is PremiumProduct & { price_inr: number } {
  return !!p && p.active && typeof p.price_inr === "number" && p.price_inr > 0;
}

export function accessFor(
  product: PremiumProduct | undefined,
  o: { ios: boolean; purchased: boolean }
): Access {
  if (!isPriced(product)) return { visible: true, locked: false, price: null };
  const price = product.price_inr;
  if (o.purchased) return { visible: true, locked: false, price };
  return { visible: !o.ios, locked: true, price };
}
