// Refer and earn: the pure rules the server relies on. The day the gift
// belongs to is India's calendar day, the gift is always 5 to 25, and every
// reward in the catalog is a real, whole wallet credit at the fixed rate.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  REWARDS, GIFT_MIN, GIFT_MAX, PUNYA_PER_RUPEE, PUNYA_PER_FRIEND, PUNYA_WELCOME,
  findReward, validReward, istDay, giftAmount, firstName, isUserId,
} from "@/lib/referral-rewards";

test("IST day: rolls over at midnight India time, not UTC", () => {
  assert.equal(istDay(new Date("2026-12-23T18:29:59Z")), "2026-12-23"); // 23:59:59 IST
  assert.equal(istDay(new Date("2026-12-23T18:30:00Z")), "2026-12-24"); // 00:00 IST
  assert.equal(istDay(new Date("2026-12-31T20:00:00Z")), "2027-01-01");
  assert.equal(istDay(new Date("2026-12-23T00:00:00Z")), "2026-12-23");
});

test("gift amount: always a whole number from 5 to 25, both ends reachable", () => {
  assert.equal(giftAmount(0), GIFT_MIN);
  assert.equal(giftAmount(0.9999999), GIFT_MAX);
  for (let i = 0; i < 2000; i++) {
    const a = giftAmount(Math.random());
    assert.ok(Number.isInteger(a) && a >= GIFT_MIN && a <= GIFT_MAX, String(a));
  }
  for (const bad of [-1, 1, 2, NaN, Infinity]) {
    const a = giftAmount(bad);
    assert.ok(a >= GIFT_MIN && a <= GIFT_MAX, `${bad} -> ${a}`);
  }
  assert.deepEqual([GIFT_MIN, GIFT_MAX], [5, 25]);
});

test("rewards catalog: every entry valid, ids unique, rate fixed", () => {
  assert.ok(REWARDS.length > 0);
  for (const r of REWARDS) assert.ok(validReward(r), r.id);
  assert.equal(new Set(REWARDS.map((r) => r.id)).size, REWARDS.length);
  assert.equal(findReward("wallet-10")?.cost, 10 * PUNYA_PER_RUPEE);
  assert.equal(PUNYA_PER_RUPEE, 50); // 500 Punya = ₹10
});

test("rewards catalog: unknown or malformed ids are refused", () => {
  for (const id of ["", "wallet-1000", "WALLET-10", 10, null, undefined, { id: "wallet-10" }]) {
    assert.equal(findReward(id), undefined, String(id));
  }
  assert.equal(validReward({ ...REWARDS[0], cost: 499 }), false);
  assert.equal(validReward({ ...REWARDS[0], walletRupees: 0, cost: 0 }), false);
  assert.equal(validReward({ ...REWARDS[0], cost: 500.5 }), false);
});

test("referral amounts are positive whole numbers", () => {
  for (const n of [PUNYA_PER_FRIEND, PUNYA_WELCOME]) assert.ok(Number.isInteger(n) && n > 0);
});

test("first name only; never an email or a phone number", () => {
  assert.equal(firstName("Asha Rao"), "Asha");
  assert.equal(firstName("  Ravi  "), "Ravi");
  assert.equal(firstName(null), "Friend");
  assert.equal(firstName(""), "Friend");
  assert.equal(firstName("asha@example.com"), "Friend");
  assert.equal(firstName("9876543210"), "Friend");
});

test("invite refs must be user ids", () => {
  assert.ok(isUserId("3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f708192"));
  for (const v of ["", "abc", "3f2b8c1e9a4d4e7b8c2a1d5e6f708192", "<script>", 42, null]) assert.equal(isUserId(v), false);
});
