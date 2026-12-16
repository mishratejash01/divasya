#!/usr/bin/env node
// ============================================================================
//  Adds every Iconify icon the code uses but lib/icon-bundle.ts lacks, so
//  icons draw on first paint with no network fetch (components/iconify.tsx).
//  Fetches only the missing icons from the public Iconify API and merges them
//  into the bundle; existing entries are left byte-for-byte as they are.
//
//    node scripts/icons-bundle.mjs            → update lib/icon-bundle.ts
//    node scripts/icons-bundle.mjs --check    → exit 1 if any icon is missing
// ============================================================================
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUNDLE = path.join(ROOT, "lib/icon-bundle.ts");

const src = fs.readFileSync(BUNDLE, "utf8");
const m = src.match(/export const ICON_COLLECTIONS: IconifyJSON\[\] = (\[[\s\S]*\]);\s*$/);
if (!m) { console.error("could not parse lib/icon-bundle.ts"); process.exit(2); }
const head = src.slice(0, m.index);
const collections = JSON.parse(m[1]);
const have = new Set(collections.flatMap((c) => [...Object.keys(c.icons), ...Object.keys(c.aliases ?? {})].map((n) => `${c.prefix}:${n}`)));

// icon names in the code: "prefix:name" literals passed as icons
const used = new Set();
const walk = (dir) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (!["node_modules", ".next", "i18n"].includes(e.name)) walk(rel); continue; }
    if (!/\.(tsx?|mts)$/.test(e.name) || rel.endsWith("icon-bundle.ts")) continue;
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const x of text.matchAll(/["'`]([a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*)["'`]/g)) used.add(x[1]);
  }
};
["components", "lib", "app"].forEach(walk);

const PREFIXES = new Set(["solar", "game-icons", "logos", "material-symbols", "mdi", "fluent-emoji", "fluent-emoji-flat",
  "fluent-emoji-high-contrast", "noto", "twemoji", "emojione", "ph", "lucide", "tabler", "mingcute", "icon-park-outline",
  "ri", "fa6-solid", "fa6-brands", "streamline", "carbon", "openmoji", "ic", "bi", "heroicons", "iconoir", "uil", "token"]);
const missing = [...used].filter((n) => PREFIXES.has(n.split(":")[0]) && !have.has(n)).sort();

if (process.argv.includes("--check")) {
  if (missing.length) { console.error(`icons missing from the bundle: ${missing.join(", ")}`); process.exit(1); }
  console.log(`all ${used.size} icon references bundled or not Iconify`);
  process.exit(0);
}
if (!missing.length) { console.log("nothing to add"); process.exit(0); }

const byPrefix = {};
missing.forEach((n) => { const [p, i] = n.split(":"); (byPrefix[p] ??= []).push(i); });
const notFound = [];
for (const [prefix, icons] of Object.entries(byPrefix)) {
  const r = await fetch(`https://api.iconify.design/${prefix}.json?icons=${icons.join(",")}`);
  if (!r.ok) { notFound.push(...icons.map((i) => `${prefix}:${i}`)); continue; }
  const data = await r.json();
  (data.not_found ?? []).forEach((i) => notFound.push(`${prefix}:${i}`));
  let c = collections.find((x) => x.prefix === prefix);
  if (!c) {
    c = { prefix, aliases: {}, icons: {} };
    if (data.width) c.width = data.width;
    if (data.height) c.height = data.height;
    collections.push(c);
  }
  for (const [name, icon] of Object.entries(data.icons ?? {})) {
    // keep each icon's own size when it differs from its collection's default
    const own = { ...icon };
    if (data.width && c.width !== data.width && own.width == null) own.width = data.width;
    if (data.height && c.height !== data.height && own.height == null) own.height = data.height;
    c.icons[name] = own;
  }
  for (const [name, alias] of Object.entries(data.aliases ?? {})) { c.aliases ??= {}; c.aliases[name] = alias; }
}
fs.writeFileSync(BUNDLE, `${head}export const ICON_COLLECTIONS: IconifyJSON[] = ${JSON.stringify(collections)};\n`);
console.log(`added ${missing.length - notFound.length} icons${notFound.length ? `; not found: ${notFound.join(", ")}` : ""}`);
