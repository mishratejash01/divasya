"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { portalRoot } from "../portal-root";
import s from "./bottom-sheet.module.css";

/**
 * A plain bottom sheet: a grab handle, an optional heading, and whatever goes
 * inside. It slides up over the whole app frame (tab bar included) and closes
 * on a tap outside it. Colours come in as CSS variables so each screen keeps
 * its own palette:
 *   --sheet-bg, --sheet-grab, --sheet-scrim
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  className,
  style,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** Extra class on the sheet's box (for screen-specific padding or colour). */
  className?: string;
  style?: CSSProperties;
}) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    if (open) {
      setMounted(true);
      // two frames: mount at the closed position, then slide up
      raf.current = requestAnimationFrame(() => {
        raf.current = requestAnimationFrame(() => setShown(true));
      });
      return () => cancelAnimationFrame(raf.current);
    }
    setShown(false);
    const t = window.setTimeout(() => setMounted(false), 320);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`${s.scrim} ${shown ? s.open : ""}`}
      style={style}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`${s.box} ${className ?? ""}`} role="dialog" aria-modal="true">
        <i className={s.grab} aria-hidden />
        {title && <b className={s.title}>{title}</b>}
        {children}
      </div>
    </div>,
    portalRoot(),
  );
}
