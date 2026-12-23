"use client";

// ============================================================================
//  DIVASYA · Refer and earn: the data behind the Refer screen
//
//  The invite link carries the person's own user id. Who joined with it, the
//  Punya per friend, the Punya balance, today's scratch gift and the rewards
//  come from /api/referral/* (migration 027). Until the summary answers (or
//  for a guest) the hook returns the honest locked state: an empty circle, no
//  per-friend promise, a locked gift and no rewards. The screen renders
//  whatever this returns.
//
//  It also carries the invite across sign-up: captureInvite() keeps a ?ref=
//  from the first visit, and claimInvite() reports it once onboarding is done.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabaseBrowser } from "./supabase";
import { isUserId } from "./referral-rewards";

/** Where an invite link sends people. */
export const INVITE_ORIGIN = "https://divasya-seven.vercel.app";

/** The person's own invite link; without a user id it is the plain site. */
export function inviteLink(userId: string | null | undefined): string {
  return userId ? `${INVITE_ORIGIN}/?ref=${encodeURIComponent(userId)}` : `${INVITE_ORIGIN}/`;
}

export type CircleFriend = {
  id: string;
  name: string;
  /** joined: signed up with the link; pending: invited, not yet joined */
  status: "joined" | "pending";
  /** ISO time of the join (or of the invite, while pending) */
  at: string;
  /** Punya credited for this friend, once joined */
  earned: number | null;
};

export type Reward = {
  id: string;
  name: string;
  cost: number;
  /** an app icon under /public, e.g. /home/tools/panchang.webp */
  art: string;
  redeemed: boolean;
};

/** Today's scratch gift. null means locked (no gift today, or no backend). */
export type Gift = { amount: number; claimed: boolean };

/** What revealing today's gift gave: the amount, and the ledger balance after it. */
export type GiftResult = { amount: number; balance: number };

export type ReferralData = {
  /** false until a referral backend answers; the screen then shows the locked state */
  live: boolean;
  link: string;
  /** the server Punya balance once live; null until then */
  balance: number | null;
  /** Punya each joined friend earns the person; null hides the promise */
  rewardPerFriend: number | null;
  circle: CircleFriend[];
  rewards: Reward[];
  gift: Gift | null;
  /**
   * Reveal and credit today's gift. Resolves to the amount and the new ledger
   * balance, or null if the server did not answer. The server credits once a
   * day; asking again returns the same amount and credits nothing more. This
   * does not move the balance yet: the card calls credit() at the beat where
   * the meter should fill.
   */
  claimGift: () => Promise<GiftResult | null>;
  /** show a ledger balance the server returned, then reload the summary */
  credit: (balance: number) => void;
  /** spend Punya on a reward; resolves true once the server granted it */
  redeem: (rewardId: string) => Promise<boolean>;
};

type Summary = {
  circle: { id: string; firstName: string; status: string; joinedAt: string; punya: number | null }[];
  punyaPerFriend: number;
  balance: number;
  gift: { day: string; revealed: boolean; amount?: number } | null;
  rewards: Reward[];
};

const EMPTY: never[] = [];

async function token(): Promise<string | null> {
  try {
    const { data } = await supabaseBrowser().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T | null> {
  const t = await token();
  if (!t) return null;
  try {
    const r = await fetch(path, {
      method: init?.method ?? "GET",
      headers: { Authorization: `Bearer ${t}`, ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export function useReferral(userId: string | null | undefined): ReferralData {
  const link = useMemo(() => inviteLink(userId), [userId]);
  const [sum, setSum] = useState<Summary | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const uidRef = useRef(userId);

  const load = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) { setSum(null); setBalance(null); return; }
    const s = await call<Summary>("/api/referral/summary");
    if (uidRef.current !== uid) return; // signed out or switched meanwhile
    if (s) { setSum(s); setBalance(s.balance); }
  }, []);

  useEffect(() => {
    uidRef.current = userId;
    setSum(null); setBalance(null);
    void load();
  }, [userId, load]);

  const claimGift = useCallback(async (): Promise<GiftResult | null> => {
    const r = await call<{ ok: boolean; amount: number; balance: number }>("/api/referral/gift", { method: "POST", body: {} });
    if (!r?.ok || typeof r.amount !== "number" || typeof r.balance !== "number") return null;
    return { amount: r.amount, balance: r.balance };
  }, []);

  const credit = useCallback((b: number) => {
    setBalance(b);
    void load();
  }, [load]);

  const redeem = useCallback(async (rewardId: string) => {
    const r = await call<{ ok: boolean; balance: number }>("/api/referral/redeem", { method: "POST", body: { rewardId } });
    if (!r?.ok) { void load(); return false; }
    setBalance(r.balance);
    return true;
  }, [load]);

  const circle = useMemo<CircleFriend[]>(
    () => (sum?.circle ?? EMPTY).map((f) => ({ id: f.id, name: f.firstName, status: "joined", at: f.joinedAt, earned: f.punya })),
    [sum],
  );
  // the gift object stays stable for the day; the card keeps its own revealed state
  const gift = useMemo<Gift | null>(
    () => (sum?.gift && typeof sum.gift.amount === "number" ? { amount: sum.gift.amount, claimed: sum.gift.revealed } : null),
    [sum],
  );

  return useMemo<ReferralData>(() => ({
    live: !!sum,
    link,
    balance: sum ? balance : null,
    rewardPerFriend: sum ? sum.punyaPerFriend : null,
    circle: sum ? circle : EMPTY,
    rewards: sum?.rewards ?? EMPTY,
    gift,
    claimGift,
    credit,
    redeem,
  }), [sum, link, balance, circle, gift, claimGift, credit, redeem]);
}

/**
 * The person's server Punya ledger balance (referrals, daily gifts, minus
 * redeemed rewards), or null for a guest or when the server does not answer.
 * The app-wide Punya adds this to the Punya earned in the app.
 */
export async function fetchPunyaBalance(): Promise<number | null> {
  const r = await call<{ balance: number }>("/api/referral/balance");
  return r && typeof r.balance === "number" && Number.isFinite(r.balance) ? r.balance : null;
}

// ── the invite, from first visit to finished onboarding ─────────────────────

const REF_KEY = "divasya:ref";
const REF_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** On app start: keep a ?ref=<user id> from the URL (the first one wins), and tidy the URL. */
export function captureInvite(): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("ref");
    if (!ref) return;
    if (isUserId(ref) && !readInvite()) {
      localStorage.setItem(REF_KEY, JSON.stringify({ ref, at: Date.now() }));
    }
    url.searchParams.delete("ref");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch { /* storage blocked: the invite is simply not carried */ }
}

function readInvite(): string | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { ref?: unknown; at?: unknown };
    if (!isUserId(v.ref) || typeof v.at !== "number" || Date.now() - v.at > REF_TTL_MS) {
      localStorage.removeItem(REF_KEY);
      return null;
    }
    return v.ref;
  } catch {
    return null;
  }
}

/**
 * After a signed-in user finishes onboarding: report the kept invite once.
 * The server decides whether it counts; the invite is cleared on any answer
 * and kept only if the request never reached the server.
 */
export async function claimInvite(selfId: string): Promise<void> {
  const ref = readInvite();
  if (!ref) return;
  if (ref === selfId) { try { localStorage.removeItem(REF_KEY); } catch {} return; }
  const t = await token();
  if (!t) return;
  try {
    await fetch("/api/referral/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: JSON.stringify({ ref }),
    });
    try { localStorage.removeItem(REF_KEY); } catch {}
  } catch { /* offline: the invite stays kept, but onboarding does not run twice */ }
}
