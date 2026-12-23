// ============================================================================
//  DIVASYA · Refer and earn: the amounts and the rewards catalog
//  Shared by the API routes (which decide every amount) and the client (which
//  only shows them). Pure: no React, no Supabase, so tests can import it.
//
//  Only rewards the app can truly deliver today are listed. Wallet credit is
//  real (it lands in wallet_ledger and is spendable in the store and on puja
//  bookings). Premium has no "Pro days" to grant (products are lifetime and
//  bought through Razorpay), so nothing premium is offered here.
// ============================================================================

/** Punya the person earns when a friend joins with their link. */
export const PUNYA_PER_FRIEND = 100;
/** Punya the friend gets for joining with a link. */
export const PUNYA_WELCOME = 50;
/** Today's scratch gift, inclusive range. */
export const GIFT_MIN = 5;
export const GIFT_MAX = 25;
/** A referral is honoured only for accounts younger than this. */
export const REFERRAL_WINDOW_DAYS = 7;
/** Wallet conversion: this many Punya buy one rupee. */
export const PUNYA_PER_RUPEE = 50;

export type RewardDef = {
  id: string;
  name: string;
  /** Punya it costs */
  cost: number;
  /** what is granted: rupees added to the Divasya Wallet */
  walletRupees: number;
  /** an app icon under /public */
  art: string;
  /** the note on the wallet entry */
  note: string;
};

export const REWARDS: readonly RewardDef[] = [
  { id: "wallet-10", name: "₹10 in your wallet", cost: 500, walletRupees: 10, art: "/home/tools/store.webp", note: "Redeemed from your Punya" },
  { id: "wallet-25", name: "₹25 in your wallet", cost: 1250, walletRupees: 25, art: "/home/tools/online-puja.webp", note: "Redeemed from your Punya" },
  { id: "wallet-50", name: "₹50 in your wallet", cost: 2500, walletRupees: 50, art: "/home/tools/my-mandir.webp", note: "Redeemed from your Punya" },
];

export function findReward(id: unknown): RewardDef | undefined {
  return typeof id === "string" ? REWARDS.find((r) => r.id === id) : undefined;
}

/** A catalog entry is sound: whole positive amounts at the fixed conversion. */
export function validReward(r: RewardDef): boolean {
  return /^[a-z0-9-]+$/.test(r.id)
    && Number.isInteger(r.cost) && r.cost > 0
    && Number.isInteger(r.walletRupees) && r.walletRupees > 0
    && r.cost === r.walletRupees * PUNYA_PER_RUPEE
    && r.art.startsWith("/") && r.name.trim().length > 0;
}

const IST_OFFSET_MS = 330 * 60 * 1000;

/** The calendar day in India (IST, UTC+5:30) as YYYY-MM-DD. */
export function istDay(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Today's gift amount from a random source in [0, 1). The server passes a
 * crypto-strong value; the result is always a whole number in GIFT_MIN..GIFT_MAX.
 */
export function giftAmount(rand: number): number {
  const r = Number.isFinite(rand) ? Math.min(Math.max(rand, 0), 0.999999999) : 0;
  return GIFT_MIN + Math.floor(r * (GIFT_MAX - GIFT_MIN + 1));
}

/** "Asha Rao" -> "Asha"; nothing usable -> "Friend". Never more than a first name. */
export function firstName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  // an email or phone typed into the name field is never shown
  if (!first || first.includes("@") || /\d{3,}/.test(first)) return "Friend";
  return first.slice(0, 24);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUserId(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}
