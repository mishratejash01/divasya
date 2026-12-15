// Kids mode is a parent's lock: only the right 4-digit PIN (or the grown-up
// question, which ends in resetKidsMode) may switch it off. And the Gita for
// Kids stories must stay complete: 18 chapters, a child-sized story each, and
// a verse to remember that really is in that chapter of public/gita.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as kids from "@/lib/kids";
import * as gk from "@/lib/gita-kids";

// lib/kids.ts touches storage only inside its functions, and only when
// `window` exists, as in the browser, so the shim can follow the imports.
const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};
g.window = globalThis;

test("a PIN is exactly four digits", () => {
  for (const ok of ["0000", "1234", "9870"]) assert.equal(kids.isValidPin(ok), true, ok);
  for (const bad of ["", "123", "12345", "12a4", " 1234", "1234 ", "١٢٣٤", "12.4"]) assert.equal(kids.isValidPin(bad), false, JSON.stringify(bad));
});

test("hashing: same PIN and salt give the same hash; another salt or PIN does not", async () => {
  const a = await kids.hashPin("4321", "salt-a");
  assert.equal(a, await kids.hashPin("4321", "salt-a"));
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, await kids.hashPin("4321", "salt-b"));
  assert.notEqual(a, await kids.hashPin("4322", "salt-a"));
});

test("the built-in SHA-256 (for pages without WebCrypto) matches the standard vectors and WebCrypto", async () => {
  const hex = (s: string) => kids.sha256Hex(new TextEncoder().encode(s));
  assert.equal(hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  const long = "a".repeat(1000) + "पिन";
  const web = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(long))).toString("hex");
  assert.equal(hex(long), web);
});

test("hashPin works where crypto.subtle is missing (a page served over plain http)", async () => {
  const withSubtle = await kids.hashPin("1357", "s1");
  const desc = Object.getOwnPropertyDescriptor(globalThis.crypto, "subtle")
    ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(globalThis.crypto), "subtle")!;
  Object.defineProperty(globalThis.crypto, "subtle", { value: undefined, configurable: true });
  try {
    assert.equal(await kids.hashPin("1357", "s1"), withSubtle);
    kids.resetKidsMode();
    assert.equal(await kids.enableKidsMode("1357"), true);
    assert.equal(await kids.disableKidsMode("1358"), false);
    assert.equal(await kids.disableKidsMode("1357"), true);
  } finally {
    delete (globalThis.crypto as unknown as Record<string, unknown>).subtle;
    if (!globalThis.crypto.subtle) Object.defineProperty(globalThis.crypto, "subtle", desc);
  }
  assert.ok(globalThis.crypto.subtle);
});

test("turning on: an invalid PIN is refused and nothing changes", async () => {
  kids.resetKidsMode();
  assert.equal(await kids.enableKidsMode("12"), false);
  assert.equal(kids.kidsModeOn(), false);
  assert.equal(store.has("divasya:kids"), false);
});

test("on and off again: the wrong PIN keeps it on, the right PIN turns it off", async () => {
  kids.resetKidsMode();
  assert.equal(await kids.enableKidsMode("2580"), true);
  assert.equal(kids.kidsModeOn(), true);
  assert.equal(await kids.disableKidsMode("0852"), false);
  assert.equal(await kids.disableKidsMode(""), false);
  assert.equal(kids.kidsModeOn(), true);
  assert.equal(await kids.disableKidsMode("2580"), true);
  assert.equal(kids.kidsModeOn(), false);
  assert.equal(store.has("divasya:kids"), false);
});

test("the PIN itself is never stored, only a salted hash", async () => {
  kids.resetKidsMode();
  await kids.enableKidsMode("7391");
  const raw = store.get("divasya:kids")!;
  assert.ok(raw && !raw.includes("7391"));
  const s = JSON.parse(raw) as { on: boolean; salt: string; hash: string };
  assert.equal(s.on, true);
  assert.equal(s.hash, await kids.hashPin("7391", s.salt));
  kids.resetKidsMode();
});

test("each time it is turned on, a fresh salt is used", async () => {
  kids.resetKidsMode();
  await kids.enableKidsMode("1111");
  const first = JSON.parse(store.get("divasya:kids")!).salt;
  kids.resetKidsMode();
  await kids.enableKidsMode("1111");
  const second = JSON.parse(store.get("divasya:kids")!).salt;
  assert.notEqual(first, second);
  kids.resetKidsMode();
});

test("forgotten PIN: reset turns kids mode off without the PIN", async () => {
  await kids.enableKidsMode("4444");
  assert.equal(kids.kidsModeOn(), true);
  kids.resetKidsMode();
  assert.equal(kids.kidsModeOn(), false);
  assert.equal(store.has("divasya:kids"), false);
});

test("the grown-up question is a times-table a young child is unlikely to know", () => {
  for (let i = 0; i < 200; i++) {
    const q = kids.grownUpQuestion();
    assert.equal(q.answer, q.a * q.b);
    assert.ok(q.a >= 6 && q.a <= 9 && q.b >= 7 && q.b <= 9);
  }
});

// ---- Gita for Kids --------------------------------------------------------

const gita = JSON.parse(readFileSync(join(process.cwd(), "public/gita.json"), "utf8")) as {
  chapters: { n: number; count: number }[];
  verses: Record<string, { s: string; t: string; e: string; h: string }>;
};
const words = (paras: string[]) => paras.join(" ").split(/\s+/).filter(Boolean).length;

test("Gita for Kids has all 18 chapters, in order", () => {
  assert.equal(gk.GITA_KIDS.length, 18);
  gk.GITA_KIDS.forEach((c, i) => assert.equal(c.n, i + 1));
});

test("every chapter is complete and child-sized", () => {
  for (const c of gk.GITA_KIDS) {
    assert.match(c.name, /Yoga$/, `ch ${c.n} traditional name`);
    assert.ok(c.title.length > 3, `ch ${c.n} title`);
    const n = words(c.story);
    assert.ok(n >= 120 && n <= 180, `ch ${c.n} story has ${n} words`);
    assert.ok(c.lesson.length > 10 && !c.lesson.includes("\n"), `ch ${c.n} lesson`);
    assert.ok(c.simple.length > 10, `ch ${c.n} verse in simple words`);
    // the house style: no em dashes in copy
    for (const s of [c.title, c.lesson, c.simple, ...c.story]) assert.ok(!s.includes("—"), `ch ${c.n} em dash`);
  }
});

test("each verse to remember is from its own chapter and exists in gita.json", () => {
  for (const c of gk.GITA_KIDS) {
    const [ch, v] = c.verse.split(".").map(Number);
    assert.equal(ch, c.n, `ch ${c.n} verse ${c.verse}`);
    const count = gita.chapters.find((x) => x.n === ch)!.count;
    assert.ok(v >= 1 && v <= count, `ch ${c.n} verse ${c.verse} out of range`);
    assert.ok(gita.verses[c.verse], `ch ${c.n} verse ${c.verse} missing`);
  }
});

test("kidsVerse: clean Sanskrit and meaning, without the speaker line or the verse number", () => {
  const v = gk.kidsVerse(gita.verses, "2.47", "en")!;
  assert.deepEqual(v.sanskrit, ["कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।", "मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥"]);
  assert.equal(v.translit.length, 2);
  assert.ok(!v.translit.join(" ").includes("||"));
  assert.ok(v.meaning.startsWith("But thou hast only the right to work"), v.meaning);

  // 6.35 opens with "श्रीभगवानुवाच |": the speaker line is not part of the verse to learn
  const s = gk.kidsVerse(gita.verses, "6.35", "en")!;
  assert.equal(s.sanskrit.length, 2);
  assert.ok(!s.sanskrit.join(" ").includes("उवाच"));
  assert.ok(!s.translit.join(" ").includes("uvāca"));

  const h = gk.kidsVerse(gita.verses, "9.26", "hi")!;
  assert.ok(!h.meaning.startsWith("।।"), h.meaning);
  assert.ok(h.meaning.startsWith("जो कोई भी भक्त"), h.meaning);
});

test("kidsVerse: a verse that runs on into the next still reads as a sentence", () => {
  const v = gk.kidsVerse(gita.verses, "16.2", "en")!;
  assert.match(v.meaning, /^[A-Z]/, v.meaning);
  assert.match(v.meaning, /\.$/, v.meaning);
});

test("kidsVerse: the avagraha dot in the transliteration becomes an apostrophe", () => {
  const v = gk.kidsVerse(gita.verses, "2.47", "en")!;
  assert.equal(v.translit[1], "mā karmaphalaheturbhūrmā te saṅgo'stvakarmaṇi");
});

test("kidsVerse: a stray quote mark from the source is dropped", () => {
  const v = gk.kidsVerse(gita.verses, "15.1", "en")!;
  assert.equal((v.meaning.match(/"/g) ?? []).length % 2, 0, v.meaning);
});

test("kidsVerse: missing data or an unknown verse gives null", () => {
  assert.equal(gk.kidsVerse(null, "2.47", "en"), null);
  assert.equal(gk.kidsVerse(gita.verses, "19.1", "en"), null);
});

// ---------------------------------------------------------------------------
//  "Picked for you": onboarding interests to home tiles (lib/types.ts)
// ---------------------------------------------------------------------------
import { INTEREST_KEYS, INTEREST_SCREENS, pickForYou } from "@/lib/types";

test("pickForYou: no interests, no shelf", () => {
  assert.deepEqual(pickForYou(null), []);
  assert.deepEqual(pickForYou(undefined), []);
  assert.deepEqual(pickForYou([]), []);
  assert.deepEqual(pickForYou(["astrology", "", "temple"]), [], "unknown keys are ignored");
});

test("pickForYou: every chosen interest shows before any gets a second tile", () => {
  assert.deepEqual(pickForYou(["kundli", "mantra", "temples"]), ["kundli", "mala", "sites", "rashifal"]);
  assert.deepEqual(pickForYou(["puja", "gita"]), ["puja", "gita", "kids"]);
  assert.deepEqual(pickForYou(["panchang"]), ["calendar", "panchang"]);
  assert.deepEqual(pickForYou(["mantra"]), ["mala"]);
});

test("pickForYou: at most four tiles, no repeats, junk and duplicates dropped", () => {
  const all = pickForYou([...INTEREST_KEYS]);
  assert.equal(all.length, 4);
  assert.deepEqual(all, ["kundli", "mala", "sites", "calendar"]);
  assert.deepEqual(pickForYou(["gita", "gita", "nope", "gita"]), ["gita", "kids"]);
  for (let i = 0; i < 200; i++) {
    const pick = INTEREST_KEYS.filter(() => Math.random() < 0.5);
    const out = pickForYou(pick);
    assert.ok(out.length <= 4);
    assert.equal(new Set(out).size, out.length, out.join());
  }
});

test("pickForYou: never Live Darshan, which iPhone must not offer", () => {
  for (const k of INTEREST_KEYS) assert.ok(!INTEREST_SCREENS[k].includes("temple" as never), k);
  assert.ok(!pickForYou([...INTEREST_KEYS].reverse()).includes("temple" as never));
});
