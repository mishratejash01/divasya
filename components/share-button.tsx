"use client";

// A small "Share on WhatsApp" pill. The text is built only when tapped, so a
// screen that refreshes its data never rebuilds a message nobody sends.

import { WhatsappLogo } from "@phosphor-icons/react";
import { useApp } from "./app-context";
import { cx } from "./ui";
import { shareToWhatsApp } from "@/lib/share";

export function ShareButton({ text, className }: {
  /** the message, or a function that builds it at tap time */
  text: string | (() => string);
  className?: string;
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
        if (t.trim()) shareToWhatsApp(t);
      }}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium text-ink",
        className,
      )}
      // ink on the surface reads on every backdrop it sits on (parchment,
      // cream, the dark mala screen); white on WhatsApp green would not
      style={{ background: "var(--surface)", border: "1px solid var(--line-strong)" }}
    >
      <WhatsappLogo size={16} weight="fill" aria-hidden style={{ color: "#1DA851" }} />
      Share on WhatsApp
    </button>
  );
}
