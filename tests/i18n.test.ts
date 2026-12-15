// The interface translator matches visible English text against a generated
// dictionary. These pin its matching rules: whitespace-insensitive exact
// matches, the original spacing kept around a translation, placeholders for
// template text ("{0} days left"), and nothing touched that is not a key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compileDict, translateText, normKey, templateKey } from "@/lib/i18n/translate";

const dict = compileDict({
  "My Kundli": "என் ஜாதகம்",
  "Rahu Kaal": "ராகு காலம்",
  "{0} days left": "{0} நாட்கள் உள்ளன",
  "Ends at {0}": "{0} மணிக்கு முடிகிறது",
  "{0} of {1}": "{1} இல் {0}",
});

test("exact text is translated, original surrounding spaces kept", () => {
  assert.equal(translateText(dict, "My Kundli"), "என் ஜாதகம்");
  assert.equal(translateText(dict, "  My Kundli "), "  என் ஜாதகம் ");
});

test("matching ignores runs of whitespace and newlines inside the text", () => {
  assert.equal(translateText(dict, "Rahu\n   Kaal"), "ராகு காலம்");
});

test("unknown text is left alone (null means: do not touch)", () => {
  assert.equal(translateText(dict, "Something else"), null);
  assert.equal(translateText(dict, "   "), null);
  assert.equal(translateText(dict, "108"), null);
});

test("template keys match with their values carried across", () => {
  assert.equal(translateText(dict, "12 days left"), "12 நாட்கள் உள்ளன");
  assert.equal(translateText(dict, "Ends at 6:42 PM"), "6:42 PM மணிக்கு முடிகிறது");
});

test("placeholders can be reordered by the translation", () => {
  assert.equal(translateText(dict, "3 of 18"), "18 இல் 3");
});

test("a template never swallows a plain key's exact match", () => {
  const d = compileDict({ "Ends at {0}": "X {0}", "Ends at noon": "Y" });
  assert.equal(translateText(d, "Ends at noon"), "Y");
});

test("key normalisation and template keys", () => {
  assert.equal(normKey("  A \n b  "), "A b");
  assert.equal(templateKey(["", " days left"]), "{0} days left");
  assert.equal(templateKey(["Ends at ", ""]), "Ends at {0}");
  assert.equal(templateKey(["", " of ", ""]), "{0} of {1}");
});
