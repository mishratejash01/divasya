// Prasad per deity in My Mandir. The Mandir's deity list is assembled at run
// time (the catalog's deities from the database plus the extra gods in
// mandir.tsx), so the ids are gathered from every source the screen draws on,
// not copied by hand: a deity added in any of them without prasad fails here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEITIES } from "@/lib/demo";
import { PRASAD_BY_DEITY, DEFAULT_PRASAD, prasadFor, type PrasadItem } from "@/lib/prasad";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

function mandirDeityIds(): string[] {
  const ids = new Set<string>(DEITIES.map((d) => d.id));
  const mandir = read("components/screens/mandir.tsx");
  // keys of FLOWERS_BY_DEITY
  const flowers = mandir.match(/FLOWERS_BY_DEITY[^=]*=\s*\{([\s\S]*?)\};/);
  assert.ok(flowers, "FLOWERS_BY_DEITY not found in mandir.tsx");
  for (const m of flowers[1].matchAll(/^\s*([a-z]+):/gm)) ids.add(m[1]);
  // ids of EXTRA_GODS
  const extra = mandir.match(/EXTRA_GODS[^=]*=\s*\[([\s\S]*?)\];/);
  assert.ok(extra, "EXTRA_GODS not found in mandir.tsx");
  for (const m of extra[1].matchAll(/id:\s*"([a-z]+)"/g)) ids.add(m[1]);
  // the catalog's deities as seeded in the database
  for (const file of ["supabase/migrations/002_catalog.sql", "supabase/migrations/011_catalog_expand.sql"]) {
    const sql = read(file);
    for (const block of sql.matchAll(/insert into public\.deities[\s\S]*?;\s*$/gm)) {
      for (const m of block[0].matchAll(/^\('([a-z]+)','/gm)) ids.add(m[1]);
    }
  }
  return [...ids].sort();
}

const allItems = (): PrasadItem[] => [...Object.values(PRASAD_BY_DEITY).flat(), ...DEFAULT_PRASAD];

test("the deity sources resolve to the Mandir's full list", () => {
  const ids = mandirDeityIds();
  // a sanity floor so a broken regex cannot pass the coverage test vacuously
  for (const id of ["ganesha", "hanuman", "krishna", "shiva", "shani", "radhakrishna", "kali"]) {
    assert.ok(ids.includes(id), `expected ${id} among ${ids.join(", ")}`);
  }
});

test("every Mandir deity has 2 to 4 prasad items of its own", () => {
  for (const id of mandirDeityIds()) {
    const items = PRASAD_BY_DEITY[id];
    assert.ok(items, `no prasad for ${id}`);
    assert.ok(items.length >= 2 && items.length <= 4, `${id} has ${items.length} items`);
    assert.deepEqual(prasadFor(id), items);
  }
});

test("an unknown deity falls back to the common offerings", () => {
  assert.deepEqual(prasadFor("not-a-deity"), DEFAULT_PRASAD);
  assert.ok(DEFAULT_PRASAD.length >= 2 && DEFAULT_PRASAD.length <= 4);
});

test("item ids are unique across every deity", () => {
  const ids = allItems().map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.filter((x, i) => ids.indexOf(x) !== i).join(", ")}`);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
});

test("every item has a name, a short note and exactly one visual that exists", () => {
  for (const it of allItems()) {
    assert.ok(it.name.trim(), `${it.id} has no name`);
    assert.ok(it.note.trim() && it.note.length <= 90, `${it.id} note is missing or long`);
    // house style: no em dashes and no capitals-only labels in copy
    assert.ok(!/—/.test(it.name + it.note), `${it.id} uses an em dash`);
    assert.ok((it.icon ? 1 : 0) + (it.img ? 1 : 0) + (it.drawn ? 1 : 0) === 1, `${it.id} needs exactly one of icon, img or drawn`);
    if (it.drawn) assert.match(it.drawn.tint, /^#[0-9A-Fa-f]{6}$/);
    if (it.icon) assert.match(it.icon, /^[a-z0-9-]+:[a-z0-9-]+$/, `${it.id} icon name`);
    if (it.img) assert.ok(existsSync(join(root, "public", it.img)), `${it.id} image ${it.img} is missing`);
  }
});
