#!/usr/bin/env node
// ============================================================================
//  Collects every piece of English interface text in the code into
//  lib/i18n/source.json — the list the dictionaries must cover.
//
//    node scripts/i18n-extract.mjs            → writes lib/i18n/source.json
//    node scripts/i18n-extract.mjs --check    → exits 1 if source.json is stale
//
//  What counts as interface text: JSX text; string literals and template
//  literals in components and display data that read like words (not class
//  names, codes, paths, URLs or Hindi). Template literals become placeholder
//  keys ("{0} days left"), matching lib/i18n/translate.ts. Reference names that
//  live in the database (tithis, nakshatras, deities…) are collected separately
//  by scripts/i18n-db.mjs into lib/i18n/source-db.json.
// ============================================================================
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- which files -----------------------------------------------------------
const INCLUDE_DIRS = ["components", "app", "lib"];
const EXCLUDE = [
  // lib/i18n is the machinery, except vocab.ts: the panchang names the engines
  // and APIs return, listed there so they become keys
  /^lib\/i18n\/(?!vocab\.ts$)/, /^lib\/icon-bundle\.ts$/,
  // server plumbing and AI prompts: never shown as interface text
  /^lib\/(ai|prompts|supabase|razorpay|wallet|devpunya|db|premium-server|referral-server|community-server|community-client|places|geocode|explain|chat|platform|premium|premium-client|user-coords|kids)\.ts$/,
  /^lib\/kundli\/(grounding|summary)\.ts$/, /^lib\/reports\//, /^lib\/kundli-report\//, /^components\/screens\/feel-demo\.tsx$/, /^lib\/astro\/(?!constants\.ts$)/,
  // legal pages are not machine-translated
  /^app\/(privacy|delete-account)\//, /^app\/layout\.tsx$/, /^app\/manifest\.ts$/,
  // API routes: only those whose responses carry display text
  /^app\/api\/(?!(panchang|calendar|transits|muhurta|matching|kundli)\/)/,
];
const EXT = /\.(tsx?|mts)$/;

function listFiles() {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (EXT.test(e.name) && !e.name.endsWith(".d.ts") && !EXCLUDE.some((re) => re.test(rel))) out.push(rel);
    }
  };
  INCLUDE_DIRS.forEach(walk);
  return out.sort();
}

// ---- what reads like text ----------------------------------------------------
const norm = (s) => s.replace(/\s+/g, " ").trim();
const NON_TEXT_PROPS = new Set([
  "className", "style", "icon", "art", "to", "id", "key", "href", "src", "type", "mode", "code", "slug",
  "color", "tint", "gradient", "shadow", "bg", "background", "ease", "variant", "tone", "role", "cat",
  "kind", "image", "img", "url", "route", "path", "sound", "fill", "stroke", "d", "viewBox", "xmlns",
  "transform", "points", "width", "height", "rel", "target", "method", "inputMode", "autoComplete",
  "lang", "dir", "accept", "name_hi", "hi", "deva", "translit", "sa", "font", "screen", "tab", "deity_id",
  "slugs", "grad", "block", "dataKey", "layout", "align", "position", "objectFit", "loading", "decoding",
  "aarti", "audio", "file", "tz", "locale", "format", "unit", "currency", "fontFamily", "error",
]);
const NON_TEXT_CALLS = new Set([
  "fetch", "getItem", "setItem", "removeItem", "createElement", "querySelector", "querySelectorAll",
  "addEventListener", "removeEventListener", "getElementById", "matchMedia", "require", "import",
  "eq", "from", "select", "order", "in", "neq", "rpc", "storage", "upload", "createSignedUrl", "log",
  "warn", "info", "debug", "logEvent", "getAttribute", "setAttribute", "hasAttribute", "closest",
  "startsWith", "endsWith", "includes", "split", "replace", "replaceAll", "match", "test", "padStart",
  "localeCompare", "toLocaleString", "toLocaleDateString", "toLocaleTimeString", "DateTimeFormat",
  "NumberFormat", "fromISO", "setZone", "toFormat", "searchParams", "get", "set", "has", "go", "vibrate", "error",
]);

function looksLikeText(s) {
  // markup (icon SVG bodies, HTML snippets) is drawing code, never interface text
  if (/^\s*</.test(s)) return false;
  // font family names and WebGL extension names are code, not interface text
  if (/^Noto (Sans|Serif)\b/.test(s) || /^[A-Z0-9]+_[a-z0-9_]+$/.test(s)) return false;
  // locale tags and SVG path data are code
  if (/^[\d.]+fr( [\d.]+fr)*$/.test(s)) return false;
  if (/^NFK?[CD]$/.test(s)) return false;
  if (/^[a-z]{2,3}(-[A-Za-z0-9]{1,8})+$/.test(s) || /^M[-\d. ]/.test(s)) return false;
  const t = norm(s);
  if (t.length < 2 || t.length > 2000) return false;
  if (!/[A-Za-z]{2}/.test(t)) return false;
  if (/[\u0900-\u0DFF]/.test(t)) return false;                      // Indic script: already translated / Sanskrit
  if (/^(https?:|\/|\.\.?\/|#|@\/|data:|mailto:|tel:|www\.)/.test(t)) return false;
  if (/^[a-z][A-Za-z0-9]*$/.test(t)) return false;                   // identifiers: home, kundliReport
  if (/^[a-z0-9_.:\-\/]+$/.test(t)) return false;                    // codes: rahu_kaal, solar:star, a-b
  if (/^\S+\/\S+$/.test(t)) return false;                            // Asia/Kolkata, image/png
  if (/^[a-z]{2}(-[A-Z]{2})?$/.test(t)) return false;                // en, en-IN
  if (/^[A-Z0-9_]+$/.test(t) && /[_0-9]/.test(t)) return false;       // CONST_NAMES
  const hasUpper = /[A-Z]/.test(t);
  if (!hasUpper && (/[(){};]/.test(t) || /\b[a-z0-9]+-[a-z0-9\[]/.test(t) || /\w:\w/.test(t) || /\[[^\]]*\]/.test(t))) return false; // class lists, CSS
  if (/^(linear|radial)-gradient\(|^rgba?\(|^#[0-9a-f]{3,8}$/i.test(t)) return false;
  if (/^[a-z-]+(, ?[a-z-]+)+$/.test(t)) return false;                // CSS property lists: "transform, opacity"
  if (/#[0-9a-fA-F]{3,8}\b|\d(px|rem|em|vh|vw|deg|ms)\b|\b(solid|dashed|dotted)\b|^\d+% /.test(t)) return false; // CSS values
  if (/^[&?]/.test(t)) return false;                                  // query strings
  if (/^Mozilla\/|AppleWebKit|Gecko\)/.test(t)) return false;           // browser user-agent strings
  if (/^\S+@\S+\.\S+$/.test(t)) return false;                             // email addresses
  if (/^url\(/.test(t) || /^[yMdHhmsaEL]+([ .:\-\/][yMdHhmsaEL]+)*$/.test(t) || t === "y exp") return false; // SVG refs, date formats
  // developer messages: lower-case sentences about code ("tob must be HH:MM", "getSession failed")
  if (/^[a-z]/.test(t) && /\b(must be|failed|required|outside provider|need a|unknown time zone)\b|[a-z][A-Z]|`/.test(t)) return false;
  if (!/[A-Z]/.test(t) && /\b\d+(\.\d+)?s\b/.test(t)) return false;            // CSS timings: "background 0.6s"
  if (!/\s/.test(t) && t.length >= 20 && /\d/.test(t)) return false;  // keys, tokens, ids — never text
  if (/\}(px|rem|em|ms|s|deg|%|vh|vw)\b/.test(t)) return false;        // CSS built from templates
  if (/^[\d\s:.,–—\-\/]*(AM|PM)?[\d\s:.,–—\-\/]*(AM|PM)?$/i.test(t)) return false; // times and ranges
  if (/^[\w-]+\.(png|jpe?g|webp|svg|mp3|json|pdf|ttf)$/i.test(t)) return false;
  return true;
}

const ENTITIES = { amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: "\u00a0", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", hellip: "\u2026", middot: "\u00b7", ndash: "\u2013", mdash: "\u2014", rarr: "\u2192", larr: "\u2190", times: "\u00d7", rupee: "\u20b9" };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? m);

function templateKey(parts) {
  return norm(parts.map((p, i) => (i < parts.length - 1 ? `${p}{${i}}` : p)).join(""));
}

// ---- walk the code -------------------------------------------------------------
function contextBlocks(node) {
  // returns true when this literal sits somewhere it can't be interface text
  const p = node.parent;
  if (!p) return false;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isImportTypeNode?.(p) || ts.isExternalModuleReference(p)) return true;
  if (ts.isLiteralTypeNode(p)) return true;                                   // type unions "en" | "hi"
  if (ts.isPropertyAssignment(p) && p.name === node) return true;             // { "key": ... }
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isCaseClause(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  // "use client" directive
  if (ts.isExpressionStatement(p) && ts.isSourceFile(p.parent)) return true;
  // walk up through ?:, ||, ??, arrays, parens to the meaningful owner
  let cur = node, owner = p;
  while (owner && (ts.isConditionalExpression(owner) || ts.isParenthesizedExpression(owner) || ts.isArrayLiteralExpression(owner) || ts.isAsExpression(owner) || ts.isSatisfiesExpression?.(owner) ||
    (ts.isBinaryExpression(owner) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(owner.operatorToken.kind)))) {
    if (ts.isConditionalExpression(owner) && owner.condition === cur) return true;
    cur = owner; owner = owner.parent;
  }
  if (!owner) return false;
  if (ts.isJsxExpression(owner)) owner = owner.parent;
  if (ts.isJsxAttribute(owner)) return NON_TEXT_PROPS.has(owner.name.getText());
  if (ts.isPropertyAssignment(owner)) return NON_TEXT_PROPS.has(owner.name.getText().replace(/['"]/g, ""));
  if (ts.isCallExpression(owner) || ts.isNewExpression(owner)) {
    const callee = owner.expression;
    const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : "";
    if (NON_TEXT_CALLS.has(name)) return true;
    if (name === "cx" || name === "clsx" || name === "useState" && false) return true;
  }
  if (ts.isVariableDeclaration(owner) && /^(cls|className|classes|style|icon|url|href|src|key|KEY|route|path)/i.test(owner.name.getText())) return true;
  return false;
}

function collect(file, sink) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (k) => { if (!sink.has(k)) sink.set(k, new Set()); sink.get(k).add(file); };
  const visit = (node) => {
    if (ts.isJsxText(node)) {
      // JSX text is raw source: "Today&apos;s" renders as "Today's"
      const t = norm(decodeEntities(node.text));
      if (t && /[A-Za-z]{2}/.test(t) && !/[\u0900-\u0DFF]/.test(t)) add(t);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!contextBlocks(node) && looksLikeText(node.text)) add(norm(node.text));
    } else if (ts.isTemplateExpression(node)) {
      if (!contextBlocks(node)) {
        const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)];
        const statics = parts.join(" ");
        const key = templateKey(parts);
        // judge the key with its slots as plain digits: the braces of "{0}"
        // would otherwise read as code and drop every all-lower-case line
        // ("{0} until {1}", "{0} days left"), while CSS built from templates
        // ("{0}px solid", "{0}s ease") still reads as CSS
        const probe = key.replace(/\{\d+\}/g, "0");
        if (looksLikeText(probe) && /[A-Za-z]{3}/.test(statics) && !/\w=/.test(key) && !/\}(px|rem|em|ms|s|deg|%|vh|vw)\b/.test(key)) add(key);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const sink = new Map();
const files = listFiles();
files.forEach((f) => collect(f, sink));
const keys = [...sink.keys()].filter((k) => k.length >= 2).sort();
const out = { note: "Generated by scripts/i18n-extract.mjs — do not edit by hand.", count: keys.length, keys };
const dest = path.join(ROOT, "lib/i18n/source.json");
const json = JSON.stringify(out, null, 1) + "\n";
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : "";
  if (cur !== json) { console.error("lib/i18n/source.json is stale: run node scripts/i18n-extract.mjs"); process.exit(1); }
  console.log(`source.json up to date (${keys.length} keys)`);
} else {
  fs.writeFileSync(dest, json);
  // the file→keys context is written outside the repo, for the translator's prompts
  const ctx = Object.fromEntries(keys.map((k) => [k, [...sink.get(k)].map((f) => path.basename(f).replace(/\.\w+$/, ""))]));
  fs.writeFileSync(process.env.I18N_CONTEXT_OUT || "/tmp/divasya-i18n-context.json", JSON.stringify(ctx));
  console.log(`${files.length} files → ${keys.length} keys → lib/i18n/source.json`);
}
