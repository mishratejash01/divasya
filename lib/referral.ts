"use client";

// ============================================================================
//  DIVASYA · Refer and earn: the data behind the Refer screen
//
//  The invite link is real: it carries the person's own user id. Everything
//  else (who joined with the link, the Punya earned per friend, today's
//  scratch gift and the rewards to redeem) needs a referral backend that does
//  not exist yet. Until it does, this hook says so honestly: an empty circle,
//  no per-friend reward, a locked gift and no rewards. The screen renders
//  whatever this returns, so wiring the backend means changing only this file.
// ============================================================================

import { useCallback, useMemo } from "react";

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

export type ReferralData = {
  /** false until a referral backend answers; the screen then shows the locked state */
  live: boolean;
  link: string;
  /** Punya each joined friend earns the person; null hides the promise */
  rewardPerFriend: number | null;
  circle: CircleFriend[];
  rewards: Reward[];
  gift: Gift | null;
  /** credit today's gift; resolves to the amount credited, or null if refused */
  claimGift: () => Promise<number | null>;
  /** spend Punya on a reward; resolves true once the server granted it */
  redeem: (rewardId: string) => Promise<boolean>;
};

const EMPTY: never[] = [];

export function useReferral(userId: string | null | undefined): ReferralData {
  const link = useMemo(() => inviteLink(userId), [userId]);
  // no backend yet: nothing to claim or redeem
  const claimGift = useCallback(async () => null, []);
  const redeem = useCallback(async (rewardId: string) => { void rewardId; return false; }, []);
  return useMemo(
    () => ({ live: false, link, rewardPerFriend: null, circle: EMPTY, rewards: EMPTY, gift: null, claimGift, redeem }),
    [link, claimGift, redeem],
  );
}
