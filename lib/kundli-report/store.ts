// ============================================================================
//  DIVASYA · Complete Kundli report — rows, steps and delivery (server only)
//  A report is one kundli_reports row moved forward by short /step calls,
//  each well inside Vercel Hobby's 60 s: write the next groups of sections,
//  or render and store the PDF. A lock (lock_token + locked_until) makes the
//  step safe to call repeatedly and concurrently: a call that finds the row
//  locked just reports where it stands. Writes go through the service role.
// ============================================================================

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "../supabase";
import type { BirthInput } from "../reports/input";
import { reportFileName } from "../reports/input";
import type { ReportFacts } from "./facts";
import { MAX_ATTEMPTS, nextGroups, progressOf, type Stage, type Status } from "./plan";
import { writeGroup } from "./writer";
import { renderCompleteReport } from "./pdf";

export const TABLE = "kundli_reports";
const BUCKET = "reports";
const LOCK_MS = 58000;
const LINK_SECONDS = 3600;

export interface ReportSections {
  facts?: ReportFacts;
  text?: Record<string, string>;
  attempts?: Record<string, number>;
}

export interface ReportRow {
  id: string;
  user_id: string;
  input: BirthInput;
  input_hash: string;
  status: Status;
  stage: Stage;
  progress: number;
  sections: ReportSections;
  pdf_path: string | null;
  error: string | null;
  lock_token: string | null;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface StepState { status: Status; stage: Stage; progress: number; error?: string | null; busy?: boolean }

export const stateOf = (r: Pick<ReportRow, "status" | "stage" | "progress" | "error">): StepState =>
  ({ status: r.status, stage: r.stage, progress: r.progress, ...(r.status === "failed" ? { error: r.error } : {}) });

export async function loadOwnReport(sb: SupabaseClient, id: string, userId: string): Promise<ReportRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await sb.from(TABLE).select("*").eq("id", id).maybeSingle();
  const row = data as ReportRow | null;
  return row && row.user_id === userId ? row : null;
}

/** Take the lock, or null when another step holds it (or the report is finished). */
async function acquire(sb: SupabaseClient, id: string): Promise<{ row: ReportRow; token: string } | null> {
  const token = randomUUID();
  const now = new Date();
  const { data } = await sb
    .from(TABLE)
    .update({ lock_token: token, locked_until: new Date(now.getTime() + LOCK_MS).toISOString() })
    .eq("id", id)
    .in("status", ["queued", "writing", "rendering"])
    .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
    .select("*");
  const row = (data as ReportRow[] | null)?.[0];
  return row ? { row, token } : null;
}

/** Save under the lock we hold, and release it. */
async function save(sb: SupabaseClient, id: string, token: string, patch: Partial<ReportRow>): Promise<void> {
  await sb.from(TABLE)
    .update({ ...patch, lock_token: null, locked_until: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("lock_token", token);
}

export const pdfPathFor = (r: Pick<ReportRow, "id" | "user_id">) => `complete/${r.user_id}/${r.id}.pdf`;

/**
 * One unit of work: write the next pending groups (in parallel, one LLM call
 * each) or, when every section is written, render and store the PDF.
 */
export async function runStep(row: ReportRow): Promise<StepState> {
  if (row.status === "done" || row.status === "failed") return stateOf(row);
  const sb = supabaseAdmin();
  const got = await acquire(sb, row.id);
  if (!got) return { ...stateOf(row), busy: true };
  const { token } = got;
  const r = got.row;
  const facts = r.sections?.facts;
  const text = { ...(r.sections?.text ?? {}) };
  const attempts = { ...(r.sections?.attempts ?? {}) };
  if (!facts) {
    await save(sb, r.id, token, { status: "failed", error: "facts_missing" });
    return { status: "failed", stage: r.stage, progress: r.progress, error: "facts_missing" };
  }

  const groups = nextGroups(text);
  if (groups.length) {
    const before = progressOf(text, { rendering: true });
    await sb.from(TABLE).update({ status: "writing", stage: before.stage, updated_at: new Date().toISOString() }).eq("id", r.id).eq("lock_token", token);
    const results = await Promise.all(groups.map(async (g) => {
      const pending = g.units.filter((u) => !text[u.id]?.trim()).map((u) => u.id);
      const last = (attempts[g.id] ?? 0) + 1 >= MAX_ATTEMPTS;
      try {
        return { g, pending, res: await writeGroup(g, facts, pending, last) };
      } catch (e) {
        return { g, pending, res: { units: {}, problems: [(e as Error).message || "write failed"] } };
      }
    }));
    let failed: string | null = null;
    for (const { g, pending, res } of results) {
      Object.assign(text, res.units);
      if (pending.every((u) => text[u])) continue;
      attempts[g.id] = (attempts[g.id] ?? 0) + 1;
      if (res.problems.length) console.warn(`kundli report ${r.id}: ${g.id} attempt ${attempts[g.id]}:`, res.problems.join(" | "));
      if (attempts[g.id] >= MAX_ATTEMPTS) failed = `writing_failed:${g.id}`;
    }
    const p = progressOf(text, { failed: !!failed, rendering: true });
    await save(sb, r.id, token, { sections: { facts, text, attempts }, status: p.status, stage: p.stage, progress: p.progress, error: failed });
    return { ...p, ...(failed ? { error: failed } : {}) };
  }

  // every section written: render and store
  try {
    await sb.from(TABLE).update({ status: "rendering", stage: "pdf", progress: 95, updated_at: new Date().toISOString() }).eq("id", r.id).eq("lock_token", token);
    const { bytes } = await renderCompleteReport(facts, text);
    const path = pdfPathFor(r);
    const up = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: true });
    if (up.error) throw new Error(`upload: ${up.error.message}`);
    await save(sb, r.id, token, { status: "done", stage: "pdf", progress: 100, pdf_path: path, error: null });
    return { status: "done", stage: "pdf", progress: 100 };
  } catch (e) {
    attempts.pdf = (attempts.pdf ?? 0) + 1;
    const failed = attempts.pdf >= 3;
    console.error(`kundli report ${r.id}: render failed`, e);
    await save(sb, r.id, token, { sections: { facts, text, attempts }, status: failed ? "failed" : "rendering", stage: "pdf", progress: 95, error: failed ? "render_failed" : null });
    return { status: failed ? "failed" : "rendering", stage: "pdf", progress: 95, ...(failed ? { error: "render_failed" } : {}) };
  }
}

/** A one-hour download link for a finished report. */
export async function signedUrl(r: ReportRow): Promise<string | null> {
  if (r.status !== "done" || !r.pdf_path) return null;
  const name = reportFileName("Kundli", `Complete ${r.input?.name ?? ""}`.trim());
  const { data, error } = await supabaseAdmin().storage.from(BUCKET).createSignedUrl(r.pdf_path, LINK_SECONDS, { download: name });
  return error ? null : data?.signedUrl ?? null;
}
