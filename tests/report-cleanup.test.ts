// A report link lives one hour, so a stored PDF is useless after that. Each
// new report clears out its folder's PDFs older than a day, so the private
// bucket never grows without end on the free plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { staleReportPaths } from "@/lib/reports/cleanup";

const now = Date.parse("2026-12-02T12:00:00Z");
const obj = (name: string, created: string) => ({ name, created_at: created });

test("PDFs older than a day are listed for removal, with their folder", () => {
  const list = [
    obj("a.pdf", "2026-12-01T11:59:00Z"),   // 24 h 1 min old
    obj("b.pdf", "2026-12-02T11:00:00Z"),   // 1 h old
    obj("c.pdf", "2026-11-20T08:00:00Z"),
  ];
  assert.deepEqual(staleReportPaths("kundli", list, now), ["kundli/a.pdf", "kundli/c.pdf"]);
});

test("fresh files, folders and odd entries are left alone", () => {
  const list = [
    obj("fresh.pdf", "2026-12-02T11:59:00Z"),
    obj(".emptyFolderPlaceholder", "2026-01-01T00:00:00Z"),
    { name: "nodate.pdf", created_at: null },
    obj("bad.pdf", "not a date"),
  ];
  assert.deepEqual(staleReportPaths("matching", list, now), []);
});

test("a custom age limit is respected", () => {
  assert.deepEqual(staleReportPaths("kundli", [obj("x.pdf", "2026-12-02T10:00:00Z")], now, 60 * 60 * 1000), ["kundli/x.pdf"]);
});
