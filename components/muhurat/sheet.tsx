"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { portalRoot } from "../portal-root";
import s from "./sheet.module.css";

/**
 * A bottom sheet that slides up over the app frame. Mounts on open, plays the
 * slide, and unmounts after the slide down, so a closed sheet costs nothing.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let b = 0;
      const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setShown(true)); });
      return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 320);
    return () => clearTimeout(t);
  }, [open]);

  if (!mounted || typeof document === "undefined") return null;
  return createPortal(
    <div
      className={`${s.sheet} ${shown ? s.open : ""}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`${s.box} no-scrollbar ${className ?? ""}`} role="dialog" aria-modal="true">
        <i className={s.grab} />
        {title && <b className={s.title}>{title}</b>}
        {children}
      </div>
    </div>,
    portalRoot()
  );
}
