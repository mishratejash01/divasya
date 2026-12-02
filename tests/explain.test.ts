// "Help me understand". The cache key must be the same for the same chart or
// the same panchang day however the client happened to order its keys, or
// every open would pay for a fresh AI answer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  canonicalJson, explainCacheKey, parseExplainRequest, pickPayload,
  cleanAiText, richParagraphs, aiTextOk, MAX_PAYLOAD_BYTES,
} from "@/lib/explain";

test("canonicalJson sorts keys at every depth and keeps array order", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: [3, 1], c: "x" } }), '{"a":{"c":"x","d":[3,1]},"b":1}');
  assert.equal(canonicalJson({ a: { c: "x", d: [3, 1] }, b: 1 }), canonicalJson({ b: 1, a: { d: [3, 1], c: "x" } }));
  assert.notEqual(canonicalJson({ a: [1, 3] }), canonicalJson({ a: [3, 1] }));
  // the same rules JSON.stringify follows for values it cannot carry
  assert.equal(canonicalJson({ a: undefined, b: null, c: NaN }), '{"b":null,"c":null}');
  assert.equal(canonicalJson([{ z: 1, y: 2 }]), '[{"y":2,"z":1}]');
  assert.equal(canonicalJson("é"), '"é"');
});

test("explainCacheKey is sha256 of kind, lang and the canonical payload", async () => {
  const p = { tithi: "Navami", date: "2 December 2026" };
  const want = createHash("sha256").update(`panchang\nen\n${canonicalJson(p)}`).digest("hex");
  assert.equal(await explainCacheKey("panchang", "en", p), want);
  assert.match(want, /^[0-9a-f]{64}$/);
});

test("explainCacheKey: key order never matters; kind, lang and values do", async () => {
  const a = await explainCacheKey("kundli", "en", { lagna: "Simha", grahas: { sun: { sign: "Karka", house: 12 } } });
  const b = await explainCacheKey("kundli", "en", { grahas: { sun: { house: 12, sign: "Karka" } }, lagna: "Simha" });
  assert.equal(a, b);
  assert.notEqual(a, await explainCacheKey("kundli", "ta", { lagna: "Simha", grahas: { sun: { sign: "Karka", house: 12 } } }));
  assert.notEqual(a, await explainCacheKey("panchang", "en", { lagna: "Simha", grahas: { sun: { sign: "Karka", house: 12 } } }));
  assert.notEqual(a, await explainCacheKey("kundli", "en", { lagna: "Kanya", grahas: { sun: { sign: "Karka", house: 12 } } }));
});

test("pickPayload keeps only the fields each kind explains", () => {
  assert.deepEqual(
    pickPayload("panchang", { tithi: "Navami", nakshatra: "Rohini", active: { name: "Labh" }, secret: 1 }),
    { tithi: "Navami", nakshatra: "Rohini" }
  );
  assert.deepEqual(
    pickPayload("kundli", { lagna: "Simha", name: "Asha", dob: "1995-08-14", yogas: ["Gaja Kesari"] }),
    { lagna: "Simha", yogas: ["Gaja Kesari"] }
  );
  assert.equal(pickPayload("kundli", { tithi: "Navami" }), null);
});

test("parseExplainRequest validates kind, lang and payload", () => {
  const ok = parseExplainRequest({ kind: "panchang", lang: "ta", payload: { tithi: "Navami" } }, 60);
  assert.deepEqual(ok, { ok: true, kind: "panchang", lang: "ta", payload: { tithi: "Navami" } });
  // lang may be left out: English
  assert.deepEqual(parseExplainRequest({ kind: "kundli", payload: { lagna: "Simha" } }, 40), {
    ok: true, kind: "kundli", lang: "en", payload: { lagna: "Simha" },
  });
  const bad = (body: unknown, bytes = 50) => {
    const r = parseExplainRequest(body, bytes);
    return r.ok ? "ok" : r.status;
  };
  assert.equal(bad({ kind: "tarot", payload: { tithi: "x" } }), 400);
  assert.equal(bad({ kind: "panchang", lang: "fr", payload: { tithi: "x" } }), 400);
  assert.equal(bad({ kind: "panchang", payload: null }), 400);
  assert.equal(bad({ kind: "panchang", payload: ["tithi"] }), 400);
  assert.equal(bad({ kind: "panchang", payload: "tithi" }), 400);
  assert.equal(bad({ kind: "panchang", payload: { unrelated: 1 } }), 400);
  assert.equal(bad(null), 400);
  assert.equal(bad({ kind: "panchang", payload: { tithi: "x" } }, MAX_PAYLOAD_BYTES * 2), 413);
});

test("parseExplainRequest: payload of 8 KB or more is refused", () => {
  const big = { tithi: "x".repeat(MAX_PAYLOAD_BYTES) };
  const r = parseExplainRequest({ kind: "panchang", payload: big }, 100);
  assert.equal(r.ok ? "ok" : r.status, 413);
  const fits = { tithi: "x".repeat(MAX_PAYLOAD_BYTES - 100) };
  assert.equal(parseExplainRequest({ kind: "panchang", payload: fits }, 100).ok, true);
});

test("cleanAiText removes markdown the screen cannot show", () => {
  assert.equal(cleanAiText("```\nHello.\n```"), "Hello.");
  assert.equal(cleanAiText("## Career\nSteady work.\n\n\n\n* Rest well."), "**Career**\nSteady work.\n\nRest well.");
  assert.equal(cleanAiText("  A calm day.  "), "A calm day.");
});

test("richParagraphs splits paragraphs and bold lead words", () => {
  assert.deepEqual(richParagraphs("**Tithi:** the lunar day.\n\nA second one."), [
    [{ text: "Tithi:", bold: true }, { text: " the lunar day.", bold: false }],
    [{ text: "A second one.", bold: false }],
  ]);
  // an unmatched marker is dropped, never shown as stars
  assert.deepEqual(richParagraphs("Half **open"), [[{ text: "Half open", bold: false }]]);
  // a heading on its own line joins the paragraph it leads
  assert.deepEqual(richParagraphs("**Career**\nSteady work."), [
    [{ text: "Career", bold: true }, { text: " Steady work.", bold: false }],
  ]);
});

test("aiTextOk: complete, long enough, in the right script", () => {
  const en = "Today the Moon moves through your fifth house, so creative work comes easily. Keep the evening quiet.";
  assert.equal(aiTextOk(en, "en", 10), true);
  assert.equal(aiTextOk("Today the Moon moves through your fifth house, so creative", "en", 5), false); // cut off
  assert.equal(aiTextOk("Short.", "en", 10), false);
  const ta = "இன்று சந்திரன் உங்கள் ஐந்தாம் வீட்டில் பயணிக்கிறார். படைப்பு வேலைகள் எளிதாக நடக்கும். மாலை நேரத்தை அமைதியாக கழியுங்கள்.";
  assert.equal(aiTextOk(ta, "ta", 8), true);
  assert.equal(aiTextOk(en, "ta", 8), false); // English where Tamil was asked
  assert.equal(aiTextOk("आज चंद्रमा आपके पंचम भाव में है। रचनात्मक काम सहज होंगे। शाम शांत रखें।", "hi", 8), true);
});

test("aiTextOk: a reply with leaked model tokens is never stored", () => {
  // seen from the Flash-Lite model in a Tamil reply: "விஷ்<bos>2026 ஆம்..."
  const ta = "இன்று சந்திரன் உங்கள் ஐந்தாம் வீட்டில் பயணிக்கிறார். யோகம் விஷ்<bos>2026 ஆம் ஆண்டு உள்ளது. மாலை நேரத்தை அமைதியாக கழியுங்கள்.";
  assert.equal(aiTextOk(ta, "ta", 8), false);
  const en = "Today the Moon moves through your fifth house <eos> so creative work comes easily. Keep the evening quiet.";
  assert.equal(aiTextOk(en, "en", 10), false);
});
