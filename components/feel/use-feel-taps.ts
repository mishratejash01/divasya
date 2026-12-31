"use client";

// The app-wide light tap: one pointerdown listener (mounted in app-shell)
// gives buttons, links and [role=button] a light haptic, and tabs, switches,
// chips and segmented controls (role tab/switch/radio/checkbox, aria-pressed,
// aria-selected, data-feel="select") a selection tick. Typing fields, disabled
// controls and anything inside [data-no-feel] stay quiet. lib/haptics keeps it
// to one haptic per touch when a component plays its own as well.
import { useEffect } from "react";
import { tapHaptic } from "@/lib/haptics";
import { tapKindFor } from "@/lib/feel-core";

const TARGETS = "button, a[href], [role=button], [role=tab], [role=switch], [role=radio], [role=checkbox], [role=option], [role=menuitem], input, select, textarea, label, summary, [data-feel]";

export function useFeelTaps() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      const start = e.target as Element | null;
      const el = start?.closest?.(TARGETS) as HTMLElement | null;
      if (!el) return;
      const kind = tapKindFor({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute("role"),
        type: el.getAttribute("type"),
        disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true",
        noFeel: !!el.closest("[data-no-feel]"),
        feel: el.getAttribute("data-feel"),
        pressed: el.hasAttribute("aria-pressed") || el.hasAttribute("aria-selected") || el.hasAttribute("aria-checked"),
        editable: el.isContentEditable,
      });
      if (kind) tapHaptic(kind);
    };
    document.addEventListener("pointerdown", onDown, { capture: false, passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
}
