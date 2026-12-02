// Report pipeline: input validation, the Nadi and Bhakoot reading behind the
// matching screen, and the two PDFs generated in-process (no upload).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream, type PDFObject } from "pdf-lib";
import { parseBirthInput, parseMatchInput, reportFileName } from "@/lib/reports/input";
import { analyseMatch, bhakootAnalysis, nadiAnalysis, nadiOf } from "@/lib/reports/match";
import { buildKundliReport } from "@/lib/reports/kundli";
import { buildMatchingReport } from "@/lib/reports/matching";
import { computeKundli } from "@/lib/kundli/index";
import { gunaMilan } from "@/lib/matching/index";

// ── input ──────────────────────────────────────────────────────────────────

test("birth input: a full, valid entry is normalised", () => {
  const r = parseBirthInput({ name: "  Aarav Sharma ", dob: "1995-08-14", tob: "06:45", place: " Varanasi " });
  assert.deepEqual(r, { ok: true, value: { name: "Aarav Sharma", dob: "1995-08-14", tob: "06:45", place: "Varanasi" } });
});

test("birth input: time is optional (unknown time becomes null)", () => {
  for (const tob of [undefined, null, ""]) {
    const r = parseBirthInput({ name: "A", dob: "1995-08-14", tob, place: "Pune" });
    assert.equal(r.ok && r.value.tob, null);
  }
});

test("birth input: clear errors for bad fields", () => {
  const bad = (x: unknown) => { const r = parseBirthInput(x); assert.equal(r.ok, false); return r.ok ? "" : r.error; };
  assert.equal(bad(null), "invalid_body");
  assert.equal(bad({ dob: "14-08-1995", place: "Pune" }), "invalid_dob");
  assert.equal(bad({ dob: "1995-02-30", place: "Pune" }), "invalid_dob"); // not a real day
  assert.equal(bad({ dob: "1850-01-01", place: "Pune" }), "invalid_dob");
  assert.equal(bad({ dob: "2999-01-01", place: "Pune" }), "invalid_dob"); // future
  assert.equal(bad({ dob: "1995-08-14", tob: "25:00", place: "Pune" }), "invalid_tob");
  assert.equal(bad({ dob: "1995-08-14", tob: "6:45pm", place: "Pune" }), "invalid_tob");
  assert.equal(bad({ dob: "1995-08-14", place: "  " }), "place_required");
  assert.equal(bad({ dob: "1995-08-14", place: "x".repeat(200) }), "place_required");
  assert.equal(bad({ name: "x".repeat(200), dob: "1995-08-14", place: "Pune" }), "invalid_name");
});

test("match input: both people are checked, the error says which", () => {
  const ok = parseMatchInput({
    groom: { name: "Rohan", dob: "1993-03-02", tob: "10:10", place: "Delhi" },
    bride: { name: "Meera", dob: "1995-08-14", place: "Varanasi" },
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(parseMatchInput({ groom: { dob: "1993-03-02", place: "Delhi" } }), { ok: false, error: "invalid_dob", who: "bride" });
  assert.deepEqual(parseMatchInput({ groom: { dob: "x", place: "Delhi" }, bride: {} }), { ok: false, error: "invalid_dob", who: "groom" });
  assert.deepEqual(parseMatchInput("nope"), { ok: false, error: "invalid_body" });
});

test("report file names are plain ASCII", () => {
  assert.equal(reportFileName("Kundli", "Aarav Sharma"), "Divasya-Kundli-Aarav-Sharma.pdf");
  assert.equal(reportFileName("Kundli", "राम"), "Divasya-Kundli.pdf");
  assert.equal(reportFileName("Matching", "Rohan & Meera!"), "Divasya-Matching-Rohan-Meera.pdf");
});

// ── Nadi and Bhakoot ──────────────────────────────────────────────────────

test("nadi of every nakshatra agrees with the Guna Milan table", () => {
  for (let n = 0; n < 27; n++) {
    const note = gunaMilan({ rashi: 0, nakshatra: n }, { rashi: 0, nakshatra: 0 }).kootas.find((k) => k.koota === "Nadi")!.note;
    assert.equal(nadiOf(n), note.split("/")[0], `nakshatra ${n}`);
  }
});

test("nadi: different nadis, no dosha", () => {
  // Ashwini (adi) and Bharani (madhya)
  assert.deepEqual(nadiAnalysis({ rashi: 0, nakshatra: 0, pada: 1 }, { rashi: 0, nakshatra: 1, pada: 1 }),
    { groom: "adi", bride: "madhya", dosha: false, exception: null });
});

test("nadi: same nadi is a dosha; the classical exceptions are named", () => {
  // Ashwini (adi, Mesha) and Ardra (adi, Mithuna): no exception
  assert.deepEqual(nadiAnalysis({ rashi: 0, nakshatra: 0, pada: 1 }, { rashi: 2, nakshatra: 5, pada: 1 }),
    { groom: "adi", bride: "adi", dosha: true, exception: null });
  // Vrishabha holds Krittika 2-4 (antya) and Rohini (antya): same nadi, same rashi
  assert.equal(nadiAnalysis({ rashi: 1, nakshatra: 2, pada: 3 }, { rashi: 1, nakshatra: 3, pada: 1 }).exception, "same_rashi");
  // Krittika pada 1 is Mesha, pada 2 is Vrishabha: same nakshatra, different rashi
  assert.equal(nadiAnalysis({ rashi: 0, nakshatra: 2, pada: 1 }, { rashi: 1, nakshatra: 2, pada: 2 }).exception, "same_nakshatra_other_rashi");
  // Rohini pada 1 and pada 3: same nakshatra and rashi, different pada
  assert.equal(nadiAnalysis({ rashi: 1, nakshatra: 3, pada: 1 }, { rashi: 1, nakshatra: 3, pada: 3 }).exception, "same_nakshatra_other_pada");
  // identical Moon: the dosha stands
  assert.equal(nadiAnalysis({ rashi: 1, nakshatra: 3, pada: 1 }, { rashi: 1, nakshatra: 3, pada: 1 }).exception, null);
});

test("bhakoot: the Moon-sign pair and the dosha pairs 2/12, 5/9, 6/8", () => {
  assert.deepEqual(bhakootAnalysis(0, 0), { pair: "1/1", dosha: false, cancelled: false, reason: null });
  assert.deepEqual(bhakootAnalysis(0, 3), { pair: "4/10", dosha: false, cancelled: false, reason: null });
  // Mesha and Kanya: 6/8, lords Mars and Mercury are not friends
  assert.deepEqual(bhakootAnalysis(0, 5), { pair: "6/8", dosha: true, cancelled: false, reason: null });
  // Mesha and Vrishchika: 8/6, both ruled by Mars
  assert.deepEqual(bhakootAnalysis(0, 7), { pair: "8/6", dosha: true, cancelled: true, reason: "same_lord" });
  // Simha and Meena: Sun and Jupiter are mutual friends
  assert.deepEqual(bhakootAnalysis(4, 11), { pair: "8/6", dosha: true, cancelled: true, reason: "friendly_lords" });
  assert.equal(bhakootAnalysis(10, 0).pair, "3/11");
  assert.equal(bhakootAnalysis(0, 1).pair, "2/12");
  assert.equal(bhakootAnalysis(0, 4).pair, "5/9");
});

// ── PDFs ───────────────────────────────────────────────────────────────────

/** Text drawn in a PDF, decoded through each font's ToUnicode map. */
async function pdfText(bytes: Uint8Array): Promise<{ pages: number; text: string }> {
  const doc = await PDFDocument.load(bytes);
  const ctx = doc.context;
  const look = (o: PDFObject | undefined) => (o instanceof PDFRef ? ctx.lookup(o) : o);
  const raw = (o: PDFObject | undefined) => {
    const s = look(o);
    return s instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(s).decode()).toString("latin1") : "";
  };
  const cmapOf = (src: string) => {
    const m = new Map<number, string>();
    const hex = (h: string) => parseInt(h, 16);
    const uni = (h: string) => String.fromCodePoint(...(h.match(/.{4}/g) ?? []).map(hex));
    for (const block of src.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? [])
      for (const [, a, b] of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) m.set(hex(a), uni(b));
    for (const block of src.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? [])
      for (const [, a, b, c] of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g))
        for (let i = hex(a); i <= hex(b); i++) m.set(i, String.fromCodePoint(hex(c) + i - hex(a)));
    return m;
  };
  let text = "";
  for (const page of doc.getPages()) {
    const fonts = new Map<string, Map<number, string>>();
    const fontDict = look(page.node.Resources()?.get(PDFName.of("Font"))) as PDFDict | undefined;
    for (const [name, ref] of fontDict?.entries() ?? []) {
      const f = look(ref) as PDFDict;
      fonts.set(name.decodeText(), cmapOf(raw(f.get(PDFName.of("ToUnicode")))));
    }
    const contents = look(page.node.get(PDFName.of("Contents")));
    const streams = contents instanceof PDFArray ? contents.asArray().map(raw) : [raw(contents)];
    let cmap = new Map<number, string>();
    for (const [, font, hex] of streams.join("\n").matchAll(/\/(\S+)\s+[\d.]+\s+Tf|<([0-9a-fA-F]*)>\s*Tj/g)) {
      if (font) cmap = fonts.get(font) ?? new Map();
      else if (hex != null) text += (hex.match(/.{4}/g) ?? []).map((g) => cmap.get(parseInt(g, 16)) ?? "?").join("") + "\n";
    }
  }
  return { pages: doc.getPageCount(), text };
}

const isPdf = (b: Uint8Array) => Buffer.from(b.subarray(0, 5)).toString("latin1") === "%PDF-";
const varanasi = { lat: 25.3176, lon: 82.9739, tz: "Asia/Kolkata" };
const delhi = { lat: 28.6139, lon: 77.209, tz: "Asia/Kolkata" };
const fixedDay = new Date("2026-12-01T06:30:00Z");

test("kundli report: a valid 2 to 4 page PDF carrying the name and the ephemeris credit", async () => {
  const kundli = await computeKundli({ dob: "1995-08-14", tob: "06:45", ...varanasi });
  const bytes = await buildKundliReport({
    person: { name: "Aarav Sharma", dob: "1995-08-14", tob: "06:45", place: "Varanasi" },
    placeLabel: "Varanasi, Uttar Pradesh, India", kundli, generatedAt: fixedDay,
  });
  assert.ok(isPdf(bytes));
  const { pages, text } = await pdfText(bytes);
  assert.ok(pages >= 2 && pages <= 4, `pages ${pages}`);
  assert.match(text, /Aarav Sharma/);
  assert.match(text, /Swiss Ephemeris/);
  assert.match(text, /Navamsa/);
  assert.match(text, /Vimshottari/);
});

test("kundli report: a name the font cannot draw does not break the PDF", async () => {
  const kundli = await computeKundli({ dob: "1995-08-14", tob: null, ...varanasi });
  const bytes = await buildKundliReport({
    person: { name: "राम", dob: "1995-08-14", tob: null, place: "Varanasi" },
    placeLabel: "Varanasi", kundli, generatedAt: fixedDay,
  });
  assert.ok(isPdf(bytes));
  const { text } = await pdfText(bytes);
  assert.match(text, /Birth time not known/);
});

test("matching report: a valid PDF with both names, the score and the credit", async () => {
  const groom = { input: { name: "Rohan Verma", dob: "1993-03-02", tob: "10:10", place: "Delhi" }, placeLabel: "Delhi, India", kundli: await computeKundli({ dob: "1993-03-02", tob: "10:10", ...delhi }) };
  const bride = { input: { name: "Meera Iyer", dob: "1995-08-14", tob: null, place: "Varanasi" }, placeLabel: "Varanasi, India", kundli: await computeKundli({ dob: "1995-08-14", tob: null, ...varanasi }) };
  const match = analyseMatch(groom, bride);
  assert.equal(match.max, 36);
  assert.equal(match.kootas.length, 8);
  assert.equal(match.bride.approximate, true);
  assert.equal(match.mangal.bride.lagnaKnown, false); // no time: Lagna left out
  const bytes = await buildMatchingReport({ match, generatedAt: fixedDay });
  assert.ok(isPdf(bytes));
  const { pages, text } = await pdfText(bytes);
  assert.ok(pages >= 1 && pages <= 3, `pages ${pages}`);
  assert.match(text, /Rohan Verma/);
  assert.match(text, /Meera Iyer/);
  assert.match(text, /Swiss Ephemeris/);
  assert.ok(text.includes(`${match.total}`), "score printed");
});

test("matching report: names the font cannot draw fall back to Groom and Bride", async () => {
  const groom = { input: { name: "राम", dob: "1993-03-02", tob: "10:10", place: "Delhi" }, placeLabel: "Delhi, India", kundli: await computeKundli({ dob: "1993-03-02", tob: "10:10", ...delhi }) };
  const bride = { input: { name: "सीता", dob: "1995-08-14", tob: "06:45", place: "Varanasi" }, placeLabel: "Varanasi, India", kundli: await computeKundli({ dob: "1995-08-14", tob: "06:45", ...varanasi }) };
  const { text } = await pdfText(await buildMatchingReport({ match: analyseMatch(groom, bride), generatedAt: fixedDay }));
  assert.match(text, /Groom and Bride/); // the running title on page 2
  assert.doesNotMatch(text, /(^|\n)'s /); // no sentence starting with a vanished name
  assert.doesNotMatch(text, / and \n/);
  assert.match(text, /\nGroom\n/); // the Mangal table row
});
