"use client";

// The PDF reports (Kundli and Horoscope Match). The server builds the PDF
// (/api/report/kundli, /api/report/matching) and answers with a one-hour
// signed link. In the app the file is saved to the phone and handed to the
// share sheet, so it can be kept, printed or sent on; on the web the link
// opens in a new tab, and if the browser blocks that the person taps it.

import { useCallback, useState } from "react";
import { authHeaders } from "@/lib/premium-client";

type Lang = "en" | "hi";
type Who = "groom" | "bride";

const MSG = {
  en: {
    signIn: "Please sign in to download the report.",
    premium: "The report is a premium feature.",
    placeGroom: "His place of birth could not be found. Check the spelling.",
    placeBride: "Her place of birth could not be found. Check the spelling.",
    placeMe: "Your place of birth could not be found. Check its spelling in your profile.",
    details: "Some birth details are missing or not valid. Check them and try again.",
    failed: "The report could not be prepared just now. Please try again.",
  },
  hi: {
    signIn: "रिपोर्ट डाउनलोड करने के लिए साइन इन करें।",
    premium: "यह रिपोर्ट प्रीमियम सुविधा है।",
    placeGroom: "वर का जन्म स्थान नहीं मिला। वर्तनी जाँचें।",
    placeBride: "वधू का जन्म स्थान नहीं मिला। वर्तनी जाँचें।",
    placeMe: "आपका जन्म स्थान नहीं मिला। प्रोफ़ाइल में उसकी वर्तनी जाँचें।",
    details: "कुछ जन्म विवरण अधूरे या गलत हैं। जाँचकर फिर से कोशिश करें।",
    failed: "रिपोर्ट अभी तैयार नहीं हो सकी। फिर से कोशिश करें।",
  },
};

function errorText(lang: Lang, status: number, code: string | undefined, who: Who | undefined): string {
  const m = MSG[lang];
  if (status === 401) return m.signIn;
  if (status === 402) return m.premium;
  if (code === "place_not_found") return who === "groom" ? m.placeGroom : who === "bride" ? m.placeBride : m.placeMe;
  if (code === "invalid_dob" || code === "invalid_tob" || code === "place_required" || code === "invalid_name") return m.details;
  return m.failed;
}

/** In the app: download the PDF into the cache and open the share sheet with it. */
export async function shareOnPhone(url: string, filename: string, title: string): Promise<boolean | null> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return null;
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    await Filesystem.downloadFile({ url, path: filename, directory: Directory.Cache });
    const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache });
    await Share.share({ title, files: [uri], dialogTitle: title });
    return true;
  } catch (e) {
    const msg = String((e as Error)?.message ?? "").toLowerCase();
    if (msg.includes("cancel")) return false;
    return null; // fall back to opening the link
  }
}

export function usePdfReport(lang: Lang) {
  const [busy, setBusy] = useState(false);
  // what went wrong, kept as facts and worded at render, so a language switch rewords it
  const [fail, setErr] = useState<{ status: number; code?: string; who?: Who } | "failed" | null>(null);
  const err = fail == null ? null : fail === "failed" ? MSG[lang].failed : errorText(lang, fail.status, fail.code, fail.who);
  // set when the browser blocked the new tab: the person taps the link instead
  const [link, setLink] = useState<string | null>(null);

  /** true once the PDF reached the share sheet or the browser (or its link is on screen) */
  const download = useCallback(async (endpoint: string, body: unknown, filename: string, title: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true); setErr(null); setLink(null);
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify(body),
      });
      const d = (await r.json().catch(() => ({}))) as { url?: string; error?: string; who?: Who };
      if (!r.ok || !d.url) { setErr({ status: r.status, code: d.error, who: d.who }); return false; }
      const shared = await shareOnPhone(d.url, filename, title);
      if (shared !== null) return shared;
      const w = window.open(d.url, "_blank");
      if (!w) setLink(d.url);
      return true;
    } catch {
      setErr("failed");
      return false;
    } finally {
      setBusy(false);
    }
  }, [busy]);

  return { busy, err, link, download };
}
