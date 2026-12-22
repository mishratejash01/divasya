#!/usr/bin/env node
// ============================================================================
//  Collects the text the app shows straight from the database into
//  lib/i18n/source-db.json, so the dictionaries cover it too: reference names
//  (tithis, nakshatras, yogas, karanas, weekdays, months, samvatsaras, rashis,
//  deities, festival names, mantra names, temples) and the short catalog text
//  shown on cards (library titles, puja names, festival muhurat / about /
//  samagri, shop and premium product names). Long-form content (library
//  article bodies, festival vidhi, the Gita, sacred-site essays) stays
//  English / Hindi and is not collected.
//
//    NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… node scripts/i18n-db.mjs
//  (all of these tables are public-read, so the anon key is enough)
//
//    node scripts/i18n-db.mjs --seeds [--api https://divasya-seven.vercel.app]
//  Without keys: reads the same columns from the seed inserts in
//  supabase/migrations/*.sql (and, with --api, the festival rows the public
//  /api/calendar serves for the next two years), and ADDS them to the keys
//  already in source-db.json — rows only the live database has are kept.
// ============================================================================
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEST = path.join(ROOT, "lib/i18n/source-db.json");

const SOURCES = {
  tithis: ["name_en"],
  nakshatras: ["name_en", "name_sa"],
  panchang_yogas: ["name_sa", "nature"],
  karanas: ["name_sa"],
  vaaras: ["name_en", "name_sa"],
  hindu_months: ["name_amanta", "name_purnimanta", "name_sa", "solar_name"],
  samvatsaras: ["name_sa"],
  rashis: ["name_en", "name_sa"],
  deities: ["name", "tagline"],
  festivals: ["name", "muhurat", "about", "samagri"],
  mantras: ["name"],
  temples: ["name", "location", "deity"],
  library_articles: ["title", "sub"],
  pujas: ["name", "benefit"],
  chadhava_items: ["name"],
  products: ["name", "subtitle"],
  product_categories: ["name", "blurb"],
  premium_products: ["title", "description"],
};
// card text, not essays: anything longer is long-form content
const MAX_LEN = 300;

const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const keys = new Set();
const take = (v) => {
  if (Array.isArray(v)) return v.forEach(take);
  if (typeof v !== "string") return;
  const t = norm(v);
  if (t.length <= MAX_LEN && /[A-Za-z]{2}/.test(t) && !/[ऀ-෿]/.test(t)) keys.add(t);
};

if (process.argv.includes("--seeds")) {
  // keep what the live database gave last time
  if (fs.existsSync(DEST)) JSON.parse(fs.readFileSync(DEST, "utf8")).keys.forEach((k) => keys.add(k));
  const dir = path.join(ROOT, "supabase/migrations");
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql") && !f.includes(".down."))) {
    for (const { table, cols, rows } of sqlInserts(fs.readFileSync(path.join(dir, f), "utf8"))) {
      const want = SOURCES[table];
      if (!want) continue;
      for (const row of rows) for (const c of want) {
        const i = cols.indexOf(c);
        if (i >= 0) take(row[i]);
      }
    }
  }
  const ai = process.argv.indexOf("--api");
  if (ai > 0) {
    const base = process.argv[ai + 1];
    const now = new Date();
    for (let k = 0; k < 24; k++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1));
      const r = await fetch(`${base}/api/calendar?year=${d.getUTCFullYear()}&month=${d.getUTCMonth() + 1}`);
      if (!r.ok) { console.error(`calendar ${d.toISOString().slice(0, 7)}: HTTP ${r.status}`); continue; }
      const m = await r.json();
      for (const day of m.days ?? []) for (const fe of day.festivals ?? []) for (const c of SOURCES.festivals) take(fe[c]);
    }
  }
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) { console.error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required (or use --seeds)"); process.exit(2); }
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  for (const [table, cols] of Object.entries(SOURCES)) {
    const { data, error } = await sb.from(table).select(cols.join(","));
    if (error) { console.error(`${table}: ${error.message}`); process.exit(1); }
    for (const row of data ?? []) for (const c of cols) take(row[c]);
  }
}

/** The rows of every `insert into public.<table> (cols) values (…), (…)` in a SQL file. */
function sqlInserts(sql) {
  const out = [];
  const head = /insert\s+into\s+public\.(\w+)\s*\(([^)]*)\)\s*values/gi;
  let m;
  while ((m = head.exec(sql))) {
    const cols = m[2].split(",").map((c) => c.trim());
    const rows = [];
    let i = head.lastIndex, depth = 0, row = null, cell = [];
    const val = () => {
      // a cell is one literal (optionally cast): a string, a JSON string array, or an array[…] of strings
      const strs = cell.filter((t) => t.s !== undefined).map((t) => t.s);
      const raw = cell.filter((t) => t.s === undefined).map((t) => t.w).join("");
      if (/^array\[/i.test(raw)) return strs;
      if (strs.length !== 1) return null;
      const s = strs[0];
      if (/::jsonb?/i.test(raw) || /^\s*\[/.test(s)) { try { const j = JSON.parse(s); return Array.isArray(j) ? j.filter((x) => typeof x === "string") : null; } catch { /* plain text */ } }
      return s;
    };
    for (; i < sql.length; i++) {
      const ch = sql[i];
      if (ch === "'") {                                  // '…' with '' escapes
        let j = i + 1, s = "";
        for (; j < sql.length; j++) {
          if (sql[j] === "'" && sql[j + 1] === "'") { s += "'"; j++; } else if (sql[j] === "'") break; else s += sql[j];
        }
        cell.push({ s }); i = j; continue;
      }
      if (ch === "$") {                                  // $tag$…$tag$
        const t = /^\$(\w*)\$/.exec(sql.slice(i));
        if (t) { const end = sql.indexOf(t[0], i + t[0].length); cell.push({ s: sql.slice(i + t[0].length, end) }); i = end + t[0].length - 1; continue; }
      }
      if (ch === "-" && sql[i + 1] === "-") { i = sql.indexOf("\n", i); if (i < 0) break; continue; }
      if (ch === "(") { depth++; if (depth === 1) { row = []; cell = []; continue; } }
      if (ch === ")") { depth--; if (depth === 0) { row.push(val()); rows.push(row); row = null; continue; } }
      if (ch === "," && depth === 1) { row.push(val()); cell = []; continue; }
      if (depth === 0 && (ch === ";" || /[a-z]/i.test(ch))) break;   // ; or "on conflict"
      if (depth >= 1) cell.push({ w: ch });
    }
    out.push({ table: m[1], cols, rows });
    head.lastIndex = i;
  }
  return out;
}

const sorted = [...keys].sort();
fs.writeFileSync(DEST,
  JSON.stringify({ note: "Generated by scripts/i18n-db.mjs — do not edit by hand.", count: sorted.length, keys: sorted }, null, 1) + "\n");
console.log(`${sorted.length} database names → lib/i18n/source-db.json`);
