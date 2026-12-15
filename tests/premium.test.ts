// Premium access rules. Every product ships with no price, which must mean
// free for everyone on every platform. Once priced: Android and web show a
// lock with the price; the iPhone app cannot sell digital goods outside
// Apple's in-app purchase (guideline 3.1.1), so it hides the feature instead —
// unless this account already owns it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { accessFor, type PremiumProduct } from "@/lib/premium";

const free: PremiumProduct = { id: "matching", title: "Kundli Matching", description: null, price_inr: null, active: true, sort: 4 };
const priced: PremiumProduct = { ...free, price_inr: 199 };

test("no price: open to everyone, iPhone included", () => {
  assert.deepEqual(accessFor(free, { ios: false, purchased: false }), { visible: true, locked: false, price: null });
  assert.deepEqual(accessFor(free, { ios: true, purchased: false }), { visible: true, locked: false, price: null });
});

test("product row missing or not loaded yet: treated as free", () => {
  assert.deepEqual(accessFor(undefined, { ios: true, purchased: false }), { visible: true, locked: false, price: null });
});

test("priced, not bought, Android or web: visible and locked at that price", () => {
  assert.deepEqual(accessFor(priced, { ios: false, purchased: false }), { visible: true, locked: true, price: 199 });
});

test("priced, not bought, iPhone: hidden, never offered for sale", () => {
  assert.deepEqual(accessFor(priced, { ios: true, purchased: false }), { visible: false, locked: true, price: 199 });
});

test("priced and bought: open everywhere, iPhone included", () => {
  assert.deepEqual(accessFor(priced, { ios: false, purchased: true }), { visible: true, locked: false, price: 199 });
  assert.deepEqual(accessFor(priced, { ios: true, purchased: true }), { visible: true, locked: false, price: 199 });
});

test("a product switched off (inactive) is free", () => {
  assert.deepEqual(accessFor({ ...priced, active: false }, { ios: true, purchased: false }), { visible: true, locked: false, price: null });
});
