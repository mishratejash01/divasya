// The generated dictionaries must cover every interface string the code has,
// carry the same placeholders, and be written in the language's own script.
// If this fails after a code change: node scripts/i18n-extract.mjs, then
// GEMINI_API_KEY=… node scripts/i18n-translate.mjs (fills only what is missing).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const keys: string[] = [...new Set([...read("lib/i18n/source.json").keys, ...read("lib/i18n/source-db.json").keys])];
const SCRIPT: Record<string, RegExp> = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, ta: /[஀-௿]/,
  te: /[ఀ-౿]/, kn: /[ಀ-೿]/, bn: /[ঀ-৿]/,
};
const ph = (s: string) => (s.match(/\{\d+\}/g) || []).sort().join(",");

test("lib/i18n/source.json matches the code", () => {
  const r = spawnSync(process.execPath, ["scripts/i18n-extract.mjs", "--check"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

for (const lang of Object.keys(SCRIPT)) {
  test(`${lang}: every interface string translated, placeholders kept, own script`, () => {
    const dict: Record<string, string> = read(`lib/i18n/dict/${lang}.json`);
    const missing = keys.filter((k) => !dict[k]);
    assert.deepEqual(missing.slice(0, 10), [], `${missing.length} strings untranslated`);
    for (const k of keys) {
      assert.equal(ph(dict[k]), ph(k), `placeholders differ for "${k}"`);
    }
    const phrases = keys.filter((k) => /[a-z]{3}/.test(k.replace(/\{\d+\}|Divasya/g, "")));
    // a name or brand of one or two capitalised words may stay as it is ("Google")
    const keepAsIs = (k: string) => dict[k] === k && k.split(/\s+/).length <= 2 && k.split(/\s+/).every((w) => /^[A-Z][A-Za-z.\-]*$/.test(w));
    const wrongScript = phrases.filter((k) => !SCRIPT[lang].test(dict[k]) && !keepAsIs(k));
    assert.deepEqual(wrongScript.slice(0, 10), [], `${wrongScript.length} translations not in the ${lang} script`);
  });
}
