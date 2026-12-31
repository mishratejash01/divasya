"use client";

// A small "Share on WhatsApp" pill. The text is built only when tapped, so a
// screen that refreshes its data never rebuilds a message nobody sends.

import { useApp } from "./app-context";
import { cx } from "./ui";
import { shareToWhatsApp } from "@/lib/share";

export function ShareButton({ text, className, signature }: {
  /** the message, or a function that builds it at tap time */
  text: string | (() => string);
  className?: string;
  /** false when the message already ends in its own link */
  signature?: boolean;
}) {
  const { haptic } = useApp();
  return (
    <button
      type="button"
      data-i18n-new
      onClick={(e) => {
        // never let the tap reach a card or tap surface around the button
        e.stopPropagation();
        haptic(8);
        const t = typeof text === "function" ? text() : text;
        if (t.trim()) shareToWhatsApp(t, { signature });
      }}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold",
        className,
      )}
      // a white button: green words and the official WhatsApp logo
      style={{ background: "#FFFFFF", color: "#128C4A", border: "1px solid #CFE7D7" }}
    >
      <img src="/brand/whatsapp.svg" alt="" aria-hidden width={20} height={20} style={{ flex: "none" }} />
      Share on WhatsApp
    </button>
  );
}
