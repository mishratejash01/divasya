"use client";

// ============================================================================
//  DIVASYA · Sharing to WhatsApp
//
//  wa.me is the one share path that works in every shell the app runs in: on
//  the web it opens WhatsApp Web or the app; inside the Android and iOS shells
//  a link to another host is handed to the system, which opens WhatsApp. The
//  Web Share API is absent from the Android WebView, so it is not relied on.
// ============================================================================

/** Where a shared message sends people: the client's website. */
export const SHARE_URL = "https://divasya.life";

/** Every shared message ends the way Aaj ka Sandesh already does, plus the site. */
export function withSignature(text: string): string {
  return `${text.trim()}\n\nShared via Divasya: ${SHARE_URL}`;
}

/** `signature: false` for a message that already carries its own link. */
export function whatsAppUrl(text: string, opts: { signature?: boolean } = {}): string {
  const body = opts.signature === false ? text.trim() : withSignature(text);
  return `https://wa.me/?text=${encodeURIComponent(body)}`;
}

/** Open WhatsApp with the message ready to send. */
export function shareToWhatsApp(text: string, opts: { signature?: boolean } = {}): void {
  if (typeof window === "undefined") return;
  window.open(whatsAppUrl(text, opts), "_blank", "noopener");
}

/**
 * The system share sheet: Capacitor's in the apps (the Android WebView has no
 * Web Share), else the Web Share API, else the clipboard. Resolves to what
 * happened, so the caller can say "Copied".
 */
export async function shareViaSystem(text: string, title = "Divasya"): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  const cancelled = (e: unknown) => /cancel|abort/i.test(String((e as Error)?.message ?? "") + String((e as Error)?.name ?? ""));
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, dialogTitle: title });
      return "shared";
    }
  } catch (e) {
    if (cancelled(e)) return "cancelled";
  }
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try { await navigator.share({ title, text }); return "shared"; }
    catch (e) { if (cancelled(e)) return "cancelled"; }
  }
  try { await navigator.clipboard.writeText(text); return "copied"; } catch { return "failed"; }
}
