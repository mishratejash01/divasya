// A language switch must change every piece of text at once and never pile
// one translation on another. These pin the rule the DOM translator follows
// for each text node (lib/i18n/dom-text.ts): English is the source, whatever
// language the node shows now; switching back to English restores it; text
// React writes later is taken as the new English.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compileDict, translateText } from "@/lib/i18n/translate";
import { retranslate, type TextMemo } from "@/lib/i18n/dom-text";

const ta = compileDict({ "My Kundli": "என் ஜாதகம்", "{0} days left": "{0} நாட்கள் உள்ளன" });
const te = compileDict({ "My Kundli": "నా జాతకం", "{0} days left": "{0} రోజులు మిగిలాయి" });
const trOf = (d: ReturnType<typeof compileDict>) => (s: string) => translateText(d, s);

/** A text node as the translator sees it: its value and our memo. */
function node(value: string) {
  let v = value;
  let memo: TextMemo;
  return {
    get value() { return v; },
    set value(x: string) { v = x; },
    apply(tr: ((s: string) => string | null) | null) {
      const r = retranslate(v, memo, tr);
      v = r.value; memo = r.memo;
    },
  };
}

test("English → Tamil → Telugu → English: each switch reads from the English", () => {
  const n = node("My Kundli");
  n.apply(trOf(ta));
  assert.equal(n.value, "என் ஜாதகம்");
  n.apply(trOf(te));
  assert.equal(n.value, "నా జాతకం");
  n.apply(null);
  assert.equal(n.value, "My Kundli");
});

test("templates keep their values across a switch", () => {
  const n = node("12 days left");
  n.apply(trOf(ta));
  assert.equal(n.value, "12 நாட்கள் உள்ளன");
  n.apply(trOf(te));
  assert.equal(n.value, "12 రోజులు మిగిలాయి");
  n.apply(null);
  assert.equal(n.value, "12 days left");
});

test("text React writes after a translation is the new English", () => {
  const n = node("My Kundli");
  n.apply(trOf(ta));
  n.value = "3 days left";           // React re-rendered the node
  n.apply(trOf(ta));
  assert.equal(n.value, "3 நாட்கள் உள்ளன");
  n.apply(null);
  assert.equal(n.value, "3 days left");
});

test("text React writes in the content language (Hindi) is never overwritten", () => {
  const n = node("My Kundli");
  n.apply(trOf(ta));
  n.value = "मेरी कुंडली";             // the screen switched to its own Hindi
  n.apply(trOf(te));
  assert.equal(n.value, "मेरी कुंडली");
  n.apply(null);
  assert.equal(n.value, "मेरी कुंडली");
});

test("text with no entry is left exactly alone, in every language", () => {
  const n = node("Rare words");
  n.apply(trOf(ta));
  assert.equal(n.value, "Rare words");
  n.apply(null);
  assert.equal(n.value, "Rare words");
});

test("a node moved into a no-translate area gets its English back", () => {
  const n = node("My Kundli");
  n.apply(trOf(ta));
  n.apply(null);                     // blocked: translated as if English
  assert.equal(n.value, "My Kundli");
});
