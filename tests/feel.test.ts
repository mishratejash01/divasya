// The feel layer's rules (lib/feel-core.ts): what each event plays, how the
// settings change that, the stored defaults, and which touch gets which tap.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FEEL_SETTINGS, FEEL_EVENTS, FEEL_MAP, TAP_WINDOW_MS,
  countAt, parseFeelSettings, resolveFeel, suppressedByTap, tapKindFor,
} from "../lib/feel-core";

const ON = { sound: true, vibration: true, voice: true };

test("every event has a feel, and outcomes play the native notification haptics", () => {
  assert.equal(FEEL_EVENTS.length, Object.keys(FEEL_MAP).length);
  for (const e of FEEL_EVENTS) assert.ok(FEEL_MAP[e], e);
  assert.equal(FEEL_MAP.success.haptic, "success");
  assert.equal(FEEL_MAP.error.haptic, "error");
  assert.equal(FEEL_MAP.warning.haptic, "warning");
  assert.equal(FEEL_MAP.paymentDone.haptic, "success");
  assert.equal(FEEL_MAP.select.haptic, "selection");
  assert.equal(FEEL_MAP.tap.haptic, "light");
});

test("events map to their sounds; ordinary touches stay silent", () => {
  assert.equal(FEEL_MAP.tap.sound, null);
  assert.equal(FEEL_MAP.select.sound, null);
  assert.equal(FEEL_MAP.success.sound, "chime");
  assert.equal(FEEL_MAP.paymentDone.sound, "chime");
  assert.equal(FEEL_MAP.punyaWon.sound, "coins");
  assert.equal(FEEL_MAP.punyaEarned.sound, "bell");
  assert.equal(FEEL_MAP.error.sound, "low");
  assert.equal(FEEL_MAP.toggle.sound, "click");
  // only a payment can speak
  assert.deepEqual(FEEL_EVENTS.filter((e) => FEEL_MAP[e].voice), ["paymentDone"]);
});

test("defaults: sound on, vibration on, spoken confirmation off", () => {
  assert.deepEqual(DEFAULT_FEEL_SETTINGS, { sound: true, vibration: true, voice: false });
  assert.deepEqual(parseFeelSettings(null), DEFAULT_FEEL_SETTINGS);
  assert.deepEqual(parseFeelSettings(""), DEFAULT_FEEL_SETTINGS);
  assert.deepEqual(parseFeelSettings("not json"), DEFAULT_FEEL_SETTINGS);
  assert.deepEqual(parseFeelSettings('{"sound":false}'), { sound: false, vibration: true, voice: false });
  assert.deepEqual(parseFeelSettings('{"voice":true,"vibration":"no"}'), { sound: true, vibration: true, voice: true });
  // reading never hands out the shared default object
  const a = parseFeelSettings(null);
  a.sound = false;
  assert.equal(DEFAULT_FEEL_SETTINGS.sound, true);
});

test("settings, options and a hidden page decide what actually plays", () => {
  assert.deepEqual(resolveFeel("paymentDone", ON), { haptic: "success", sound: "chime", voice: true });
  assert.deepEqual(resolveFeel("paymentDone", DEFAULT_FEEL_SETTINGS), { haptic: "success", sound: "chime", voice: false });
  assert.deepEqual(resolveFeel("paymentDone", { ...ON, sound: false }), { haptic: "success", sound: null, voice: false });
  assert.deepEqual(resolveFeel("paymentDone", { ...ON, vibration: false }), { haptic: null, sound: "chime", voice: true });
  // never a sound (or a voice) while the app is in the background
  assert.deepEqual(resolveFeel("paymentDone", ON, {}, false), { haptic: "success", sound: null, voice: false });
  // a screen that already rang its own bell
  assert.equal(resolveFeel("punyaEarned", ON, { sound: false }).sound, null);
  assert.equal(resolveFeel("punyaEarned", ON, { haptic: false }).haptic, null);
  assert.equal(resolveFeel("punyaEarned", ON, { sound: false }).haptic, "medium");
});

test("the app-wide tap: light for buttons and links, a selection tick for controls, none for fields", () => {
  assert.equal(tapKindFor({ tag: "button" }), "light");
  assert.equal(tapKindFor({ tag: "a" }), "light");
  assert.equal(tapKindFor({ tag: "div", role: "button" }), "light");
  assert.equal(tapKindFor({ tag: "button", role: "tab" }), "selection");
  assert.equal(tapKindFor({ tag: "button", role: "switch" }), "selection");
  assert.equal(tapKindFor({ tag: "button", pressed: true }), "selection");
  assert.equal(tapKindFor({ tag: "button", feel: "select" }), "selection");
  assert.equal(tapKindFor({ tag: "input", type: "text" }), null);
  assert.equal(tapKindFor({ tag: "textarea" }), null);
  assert.equal(tapKindFor({ tag: "select" }), null);
  assert.equal(tapKindFor({ tag: "input", type: "checkbox" }), "selection");
  assert.equal(tapKindFor({ tag: "button", noFeel: true }), null);
  assert.equal(tapKindFor({ tag: "button", disabled: true }), null);
  assert.equal(tapKindFor({ tag: "div", editable: true, role: "button" }), null);
  assert.equal(tapKindFor({ tag: "button", feel: "none" }), null);
});

test("a component's own tap just after the global tap is not felt twice; outcomes always are", () => {
  const t = 10_000;
  assert.equal(suppressedByTap("light", t + 100, t), true);
  assert.equal(suppressedByTap("medium", t + 200, t), true);
  assert.equal(suppressedByTap("selection", t + 50, t), true);
  assert.equal(suppressedByTap("light", t + TAP_WINDOW_MS + 1, t), false);
  assert.equal(suppressedByTap("heavy", t + 50, t), false);
  assert.equal(suppressedByTap("success", t + 50, t), false);
  assert.equal(suppressedByTap("error", t + 50, t), false);
  assert.equal(suppressedByTap("warning", t + 50, t), false);
});

test("the count-up starts at 0, rises, and ends exactly on the amount", () => {
  assert.equal(countAt(250, 0), 0);
  assert.equal(countAt(250, 1), 250);
  assert.equal(countAt(250, 2), 250);
  assert.ok(countAt(250, 0.5) > 125, "eases out: past half by the midpoint");
  let last = -1;
  for (let p = 0; p <= 1; p += 0.05) { const v = countAt(1299, p); assert.ok(v >= last); last = v; }
});
