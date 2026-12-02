"use client";

// "Download report (PDF)" for the Kundli and Kundli Matching screens. The
// server builds the PDF and returns a one-hour signed link on the Supabase
// host; window.open hands it to the phone's browser from the app shells,
// which can show and save a PDF where the app's WebView cannot.

import { useState } from "react";
import { useApp } from "./app-context";
import { Iconify } from "./iconify";
import { PremiumGate } from "./premium-gate";
import { authHeaders } from "@/lib/premium-client";

export interface ReportPerson {
  name: string;
  dob: string;
  tob: string | null;
  place: string;
}

type Who = "groom" | "bride";

// One whole sentence per failure, so each one translates on its own.
function errorText(status: number, code: string | undefined, who: Who | undefined): string {
  if (status === 401) return "Please sign in to download the report.";
  if (status === 402) return "The report is a premium feature.";
  if (code === "place_not_found") {
    if (who === "groom") return "The groom's place of birth could not be found. Check the spelling.";
    if (who === "bride") return "The bride's place of birth could not be found. Check the spelling.";
    return "Your place of birth could not be found. Check its spelling in your profile.";
  }
  if (code === "invalid_dob" || code === "invalid_tob" || code === "place_required" || code === "invalid_name") {
    return "Some birth details are missing or not valid. Check them and try again.";
  }
  return "The report could not be prepared just now. Please try again.";
}

function ReportDownload({ endpoint, body, note }: { endpoint: string; body: unknown; note?: string }) {
  const { haptic } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Set when the browser blocked the new tab (iOS Safari does after an
  // await): the person taps the link instead.
  const [link, setLink] = useState<string | null>(null);

  async function download() {
    if (busy) return;
    haptic(8);
    setBusy(true);
    setErr(null);
    setLink(null);
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify(body),
      });
      const d = (await r.json().catch(() => ({}))) as { url?: string; error?: string; who?: Who };
      if (!r.ok || !d.url) { setErr(errorText(r.status, d.error, d.who)); return; }
      const w = window.open(d.url, "_blank");
      if (!w) setLink(d.url);
    } catch {
      setErr("The report could not be prepared just now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-i18n-new>
      <button
        onClick={download}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[13.5px] font-medium btn-saffron disabled:opacity-60"
      >
        <Iconify icon="solar:download-minimalistic-bold-duotone" width={18} height={18} />
        <span>{busy ? "Preparing your report…" : "Download report (PDF)"}</span>
      </button>
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-[var(--line-card)] py-2.5 text-[13px] font-medium text-[var(--bhagwa)]"
        >
          <Iconify icon="solar:file-text-bold-duotone" width={17} height={17} />
          <span>Your report is ready. Open it</span>
        </a>
      )}
      {err && <p className="mt-2 text-center text-[11.5px] text-[var(--avoid)]">{err}</p>}
      {!err && note && <p className="mt-2 text-center text-[10.5px] leading-snug text-muted">{note}</p>}
    </div>
  );
}

/** The signed-in person's own Janma Kundli as a PDF, from their profile. */
export function KundliReportButton() {
  const { profile, user, go } = useApp();
  return (
    <PremiumGate product="kundli_report" compact>
      {profile?.dob && profile.birthplace ? (
        <ReportDownload
          endpoint="/api/report/kundli"
          body={{ name: profile.name ?? "", dob: profile.dob, tob: profile.tob || null, place: profile.birthplace }}
          note="Your charts, planets, yogas and dashas in one file you can save or print. The link stays open for one hour."
        />
      ) : (
        <div data-i18n-new className="rounded-xl border border-[var(--line-strong)] p-3.5 text-center">
          <p className="text-[12.5px] leading-snug text-muted">
            {user
              ? "Add your birth date and place of birth in your profile to download your Kundli report."
              : "Sign in and add your birth details to download your Kundli report."}
          </p>
          <button onClick={() => go(user ? "profile" : "signin")} className="mt-2.5 text-[13px] font-medium text-[var(--bhagwa)]">
            {user ? "Open profile" : "Sign in"}
          </button>
        </div>
      )}
    </PremiumGate>
  );
}

/**
 * The matching report for the pair on screen. Pass the details the result was
 * computed from, not the live form, so the PDF always matches what is shown.
 */
export function MatchingReportButton({ groom, bride }: { groom: ReportPerson; bride: ReportPerson }) {
  return (
    <PremiumGate product="matching" compact>
      <ReportDownload
        endpoint="/api/report/matching"
        body={{ groom, bride }}
        note="Both charts, the eight kootas and the doshas in one file you can save or share. The link stays open for one hour."
      />
    </PremiumGate>
  );
}
