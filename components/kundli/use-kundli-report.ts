"use client";

// The complete horoscope report (premium "kundli_complete"). After purchase
// the server writes it stage by stage: POST /api/kundli-report/start gives an
// id, then POST /api/kundli-report/step is called until the report is done or
// failed. The id is kept in localStorage, so leaving the screen and coming back
// picks the loop up where it stopped. GET /api/kundli-report/mine tells us if a
// finished report already exists.

import { useCallback, useEffect, useRef, useState } from "react";
import { authHeaders } from "@/lib/premium-client";

export const STAGES = ["chart", "planets", "timeline", "remedies", "pdf"] as const;

export type ReportPhase = "idle" | "generating" | "stalled" | "done" | "failed";
export interface ReportState {
  phase: ReportPhase;
  id: string | null;
  stage: string | null;
  /** 0..1 */
  progress: number;
}

type Status = { status?: string; stage?: string; progress?: number; url?: string; id?: string };

const keyFor = (uid: string) => `kd-report:${uid}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frac = (p: unknown) => {
  const n = typeof p === "number" && Number.isFinite(p) ? p : 0;
  return Math.max(0, Math.min(1, n > 1 ? n / 100 : n));
};

async function call(path: string, body?: unknown): Promise<Status> {
  const r = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const d = (await r.json().catch(() => ({}))) as Status & { report?: Status | null };
  if (!r.ok) throw Object.assign(new Error(String((d as { error?: string }).error ?? r.status)), { status: r.status });
  return d;
}

export function useKundliReport(userId: string | null) {
  const [st, setSt] = useState<ReportState>({ phase: "idle", id: null, stage: null, progress: 0 });
  const alive = useRef(true);
  const running = useRef<string | null>(null);

  const store = useCallback((id: string | null) => {
    if (!userId) return;
    try { if (id) localStorage.setItem(keyFor(userId), id); else localStorage.removeItem(keyFor(userId)); } catch { /* storage blocked */ }
  }, [userId]);

  const loop = useCallback(async (id: string) => {
    if (running.current === id) return;
    running.current = id;
    setSt((s) => ({ ...s, phase: "generating", id }));
    let misses = 0;
    while (alive.current && running.current === id) {
      try {
        const d = await call("/api/kundli-report/step", { id });
        misses = 0;
        if (!alive.current) break;
        if (d.status === "done") {
          setSt({ phase: "done", id, stage: "pdf", progress: 1 });
          break;
        }
        if (d.status === "failed") {
          store(null);
          setSt({ phase: "failed", id: null, stage: null, progress: 0 });
          break;
        }
        setSt({ phase: "generating", id, stage: d.stage ?? null, progress: frac(d.progress) });
        await sleep(500);
      } catch (e) {
        const status = (e as { status?: number }).status;
        if (status === 404) { store(null); setSt({ phase: "failed", id: null, stage: null, progress: 0 }); break; }
        if (++misses >= 5) { setSt((s) => ({ ...s, phase: "stalled" })); break; }
        await sleep(1500 * misses);
      }
    }
    if (running.current === id) running.current = null;
  }, [store]);

  // on opening: a report this person started, or a finished one on the server
  useEffect(() => {
    alive.current = true;
    if (!userId) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(keyFor(userId)); } catch { /* storage blocked */ }
    (async () => {
      if (saved) {
        try {
          const d = await call(`/api/kundli-report/${encodeURIComponent(saved)}`);
          if (!alive.current) return;
          if (d.status === "done") { setSt({ phase: "done", id: saved, stage: "pdf", progress: 1 }); return; }
          if (d.status !== "failed") {
            setSt({ phase: "generating", id: saved, stage: d.stage ?? null, progress: frac(d.progress) });
            loop(saved);
            return;
          }
          store(null);
        } catch (e) {
          if ((e as { status?: number }).status === 404) store(null);
          else { setSt({ phase: "stalled", id: saved, stage: null, progress: 0 }); return; }
        }
      }
      try {
        const raw = (await call("/api/kundli-report/mine")) as Status & { report?: Status | null };
        const d = raw.report ?? raw;
        if (alive.current && d?.status === "done" && d.id) {
          store(d.id);
          setSt({ phase: "done", id: d.id, stage: "pdf", progress: 1 });
        }
      } catch { /* no finished report, or the lookup failed: show the purchase */ }
    })();
    return () => { alive.current = false; running.current = null; };
  }, [userId, loop, store]);

  /** Start writing the report; true once the server accepted it. */
  const start = useCallback(async (person: { name: string; dob: string; tob: string | null; place: string }): Promise<boolean> => {
    try {
      const d = await call("/api/kundli-report/start", person);
      if (!d.id) return false;
      store(d.id);
      setSt({ phase: "generating", id: d.id, stage: STAGES[0], progress: 0 });
      loop(d.id);
      return true;
    } catch {
      return false;
    }
  }, [loop, store]);

  const resume = useCallback(() => { if (st.id) loop(st.id); }, [st.id, loop]);

  /** A fresh link to the finished PDF (signed links expire, so ask each time). */
  const fileUrl = useCallback(async (): Promise<string | null> => {
    if (!st.id) return null;
    try {
      const d = await call(`/api/kundli-report/${encodeURIComponent(st.id)}`);
      return d.status === "done" && d.url ? d.url : null;
    } catch {
      return null;
    }
  }, [st.id]);

  const dismissFailed = useCallback(() => setSt((s) => (s.phase === "failed" ? { ...s, phase: "idle" } : s)), []);

  return { ...st, start, resume, fileUrl, dismissFailed };
}
