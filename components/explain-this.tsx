"use client";

// "Would you like help understanding this?" A quiet card for the Kundli and
// Panchang screens: on Yes it asks /api/explain for a plain-words reading of
// exactly what the person is looking at, in their language.

import { useEffect, useState } from "react";
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import { useApp } from "./app-context";
import { Iconify } from "./iconify";
import { langInfo } from "@/lib/i18n/langs";
import { canonicalJson, richParagraphs } from "@/lib/explain";

// Answers already fetched this session, by what was explained and in which language.
const answers = new Map<string, string>();
// What the person asked to have explained (any language): after a language
// switch the explanation is fetched again in the new language on its own,
// instead of the card going back to asking.
const asked = new Set<string>();

type State = { sig: string; status: "loading" | "done" | "error"; text?: string };

export function ExplainThis({ kind, payload }: { kind: "kundli" | "panchang"; payload: Record<string, unknown> }) {
  const { uiLang, haptic } = useApp();
  // A new chart, a new day or a new language is a new question.
  const base = `${kind}\n${canonicalJson(payload)}`;
  const sig = `${kind}\n${uiLang}\n${canonicalJson(payload)}`;
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(true);

  const cached = answers.get(sig);
  const cur: State | null = state?.sig === sig ? state : cached ? { sig, status: "done", text: cached } : null;

  const ask = async (auto = false) => {
    if (!auto) haptic(6);
    asked.add(base);
    setOpen(true);
    setState({ sig, status: "loading" });
    try {
      const r = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, payload, lang: uiLang }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || typeof d?.text !== "string") throw new Error("unavailable");
      answers.set(sig, d.text);
      setState((s) => (s?.sig === sig ? { sig, status: "done", text: d.text } : s));
    } catch {
      setState((s) => (s?.sig === sig ? { sig, status: "error" } : s));
    }
  };

  // a new language for something already explained: explain it again, in that language
  useEffect(() => {
    if (!answers.has(sig) && asked.has(base) && state?.sig !== sig) void ask(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return (
    <section
      data-i18n-new
      className="rounded-xl border p-3.5"
      style={{ background: "var(--surface)", borderColor: "var(--line-card)" }}
      aria-live="polite"
    >
      <div className="flex items-start gap-2.5">
        <Iconify icon="solar:lightbulb-minimalistic-bold-duotone" width={22} className="mt-px shrink-0" style={{ color: "#1C1C1E" }} />
        <div className="min-w-0 flex-1">
          {cur?.status === "done" ? (
            <button
              onClick={() => { haptic(4); setOpen((o) => !o); }}
              className="flex w-full items-center justify-between gap-2 text-left"
              aria-expanded={open}
            >
              <span className="font-display text-[14.5px] text-ink">In plain words</span>
              <span className="flex shrink-0 items-center gap-1 text-[11.5px] text-ink">
                {open ? <>Show less <CaretUp size={13} /></> : <>Show explanation <CaretDown size={13} /></>}
              </span>
            </button>
          ) : (
            <>
              <p className="font-display text-[14.5px] leading-snug text-ink">Would you like help understanding this?</p>
              <p className="mt-0.5 text-[11.5px] text-ink">
                {kind === "kundli"
                  ? "A short, simple explanation of your chart, every term explained."
                  : "A short, simple explanation of today's panchang, every term explained."}
              </p>
            </>
          )}

          {!cur && (
            <button onClick={() => ask()} className="mt-3 rounded-full px-5 py-2.5 text-[13px] font-medium text-white" style={{ background: "#1C1C1E" }}>
              Yes, explain
            </button>
          )}

          {cur?.status === "loading" && (
            <div className="mt-3 space-y-2" aria-label="Loading">
              {[100, 92, 96, 64].map((w, i) => (
                <div key={i} className="h-3 rounded shimmer" style={{ width: `${w}%`, background: "var(--surface-2)" }} />
              ))}
              <p className="pt-1 text-[11px] text-ink">Writing a simple explanation…</p>
            </div>
          )}

          {cur?.status === "error" && (
            <div className="mt-3">
              <p className="text-[12.5px] text-ink">The explanation could not be prepared just now.</p>
              <button onClick={() => ask()} className="mt-2.5 rounded-lg btn-ghost px-4 py-2 text-[12.5px] font-medium">
                Try again
              </button>
            </div>
          )}

          {cur?.status === "done" && open && cur.text && (
            <div className="mt-2.5 measure space-y-2.5 text-[13.5px] leading-relaxed text-ink" translate="no" lang={langInfo(uiLang).bcp47}>
              {richParagraphs(cur.text).map((p, i) => (
                <p key={i}>
                  {p.map((part, j) => part.bold
                    ? <span key={j} className="font-medium" style={{ color: "var(--icon-ink)" }}>{part.text}</span>
                    : <span key={j}>{part.text}</span>)}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
