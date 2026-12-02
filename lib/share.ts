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
  return `${text.trim()}\n\nShared via Divasya · ${SHARE_URL}`;
}

export function whatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(withSignature(text))}`;
}

/** Open WhatsApp with the message ready to send. */
export function shareToWhatsApp(text: string): void {
  if (typeof window === "undefined") return;
  window.open(whatsAppUrl(text), "_blank", "noopener");
}
