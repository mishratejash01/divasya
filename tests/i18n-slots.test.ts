// A template's filled-in values are data from the engines ("Udveg", "Rohini"):
// when a value is itself a whole dictionary entry it is translated too, so
// "Udveg until 12:14 AM" reads fully in the language. Times, numbers and
// values with no entry stay exactly as they are, and patterns never recurse.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compileDict, translateText } from "@/lib/i18n/translate";

const dict = compileDict({
  "Udveg": "उद्वेग",
  "Rohini": "रोहिणी",
  "Shukla Chaturdashi": "शुक्ल चतुर्दशी",
  "AM": "पूर्वाह्न",
  "{0} until {1}": "{1} तक {0}",
  "{0} nakshatra": "{0} नक्षत्र",
  "{0} days left": "{0} दिन बाकी",
  "Ends at {0}": "{0} पर समाप्त",
});

test("a slot that is an exact entry is translated inside the pattern", () => {
  assert.equal(translateText(dict, "Udveg until 12:14 AM"), "12:14 AM तक उद्वेग");
  assert.equal(translateText(dict, "Rohini nakshatra"), "रोहिणी नक्षत्र");
  assert.equal(translateText(dict, "Shukla Chaturdashi nakshatra"), "शुक्ल चतुर्दशी नक्षत्र");
});

test("times and numbers in slots stay as they are", () => {
  assert.equal(translateText(dict, "12 days left"), "12 दिन बाकी");
  assert.equal(translateText(dict, "Ends at 6:42 PM"), "6:42 PM पर समाप्त");
});

test("a slot with no entry is kept in English", () => {
  assert.equal(translateText(dict, "Somewhere until 5:00 PM"), "5:00 PM तक Somewhere");
});

test("slots are not matched against patterns (no recursion)", () => {
  // "Ends at 3" would match a pattern, but slots only use exact entries
  assert.equal(translateText(dict, "Ends at 3 until 4"), "4 तक Ends at 3");
});

const withDates = compileDict({
  "Tuesday": "मंगलवार", "December": "दिसंबर", "February": "फ़रवरी", "Tue": "मंगल", "Dec": "दिसंबर",
  "Next festival {0}": "अगला पर्व {0}",
});

test("English dates swap their month and weekday names, digits kept", () => {
  assert.equal(translateText(withDates, "22 December 2026"), "22 दिसंबर 2026");
  assert.equal(translateText(withDates, "Tuesday, 22 December"), "मंगलवार, 22 दिसंबर");
  assert.equal(translateText(withDates, "Tue, 22 Dec"), "मंगल, 22 दिसंबर");
  assert.equal(translateText(withDates, "December 2026"), "दिसंबर 2026");
  assert.equal(translateText(withDates, "Next festival 22 December"), "अगला पर्व 22 दिसंबर");
});

test("a date is left alone when a name has no entry, and non-dates are not dates", () => {
  assert.equal(translateText(withDates, "11 March"), null);
  assert.equal(translateText(withDates, "December plans"), null);
  assert.equal(translateText(withDates, "Tuesday 22"), null);
});
