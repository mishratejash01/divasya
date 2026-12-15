"use client";

// ============================================================================
//  DIVASYA · Image lightbox
//
//  Tap a picture to see it full screen: a dark backdrop, the image as large as
//  the screen allows, a close button, and (with several images) swipe or the
//  arrows to move between them. Tap outside the image, press Escape, or use
//  the phone's back button to close.
//
//  Back closes the lightbox, not the screen beneath it. The app turns every
//  popstate into a screen pop (app-context), so the lightbox pushes its own
//  history entry and catches that entry's popstate first, in the capture
//  phase, and stops it there. Closed any other way, it takes its entry back
//  off the stack and swallows that popstate too, so the two stacks stay in
//  step.
//
//  Mounts in the app frame (portalRoot), so no page behind it moves: nothing
//  here touches the body's overflow.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { portalRoot } from "./portal-root";

const MARK = "divasyaLightbox";
// open lightboxes; lets a remount (React's dev double effect) keep the entry
let live = 0;

type Props = {
  images: string[];
  /** which image opens first */
  index?: number;
  onClose: () => void;
  /** describes the pictures for screen readers, e.g. the puja's name */
  alt?: string;
};

export function ImageLightbox({ images, index = 0, onClose, alt = "" }: Props) {
  const list = images.filter(Boolean);
  const [i, setI] = useState(() => Math.min(Math.max(0, index), Math.max(0, list.length - 1)));
  const [dir, setDir] = useState(0);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const closeBtn = useRef<HTMLButtonElement | null>(null);

  const many = list.length > 1;
  const go = useCallback((step: number) => {
    const n = i + step;
    if (n < 0 || n >= list.length) return;
    setDir(step);
    setI(n);
  }, [i, list.length]);
  const goRef = useRef(go);
  goRef.current = go;

  // Back button / gesture: our own history entry, caught before the app's.
  useEffect(() => {
    live += 1;
    let popped = false;
    const state = (window.history.state ?? {}) as Record<string, unknown>;
    if (!state[MARK]) window.history.pushState({ ...state, [MARK]: true }, "");
    const onPop = (e: PopStateEvent) => {
      popped = true;
      e.stopImmediatePropagation();
      window.removeEventListener("popstate", onPop, true);
      closeRef.current();
    };
    window.addEventListener("popstate", onPop, true);
    return () => {
      live -= 1;
      window.removeEventListener("popstate", onPop, true);
      if (popped) return;
      // Decide after this tick: a dev remount re-adopts the entry instead.
      window.setTimeout(() => {
        const s = (window.history.state ?? {}) as Record<string, unknown>;
        if (live > 0 || !s[MARK]) return;
        const swallow = (e: PopStateEvent) => {
          e.stopImmediatePropagation();
          window.removeEventListener("popstate", swallow, true);
        };
        window.addEventListener("popstate", swallow, true);
        window.history.back();
      }, 0);
    };
  }, []);

  // Keys, and focus that returns to where it was.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeRef.current(); }
      else if (e.key === "ArrowRight") goRef.current(1);
      else if (e.key === "ArrowLeft") goRef.current(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  // the neighbours load ahead, so a swipe never lands on a blank
  const prev = list[i - 1], next = list[i + 1];
  useEffect(() => {
    for (const s of [prev, next]) if (s) { const im = new Image(); im.src = s; }
  }, [prev, next]);

  if (typeof document === "undefined" || list.length === 0) return null;
  const src = list[i];

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={alt || "Image preview"}
      data-i18n-new
      className="fixed inset-0 z-[130] select-none"
      style={{ background: "rgba(8,6,4,0.94)", touchAction: "none" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      // React bubbles portal events through the component tree: keep every
      // tap here from reaching a card or sheet that rendered the lightbox
      onClick={(e) => { e.stopPropagation(); closeRef.current(); }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* the picture, inset from the notch and the home bar */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          paddingTop: "calc(env(safe-area-inset-top, 0px) + 56px)",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 44px)",
          paddingLeft: "max(env(safe-area-inset-left, 0px), 8px)",
          paddingRight: "max(env(safe-area-inset-right, 0px), 8px)",
        }}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={src}
            custom={dir}
            className="flex h-full w-full items-center justify-center"
            // custom carries the direction to the image that is leaving too
            variants={{
              enter: (d: number) => ({ opacity: 0, x: d * 60 }),
              center: { opacity: 1, x: 0 },
              exit: (d: number) => ({ opacity: 0, x: d * -60 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            drag={many ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50 || info.velocity.x < -400) go(1);
              else if (info.offset.x > 50 || info.velocity.x > 400) go(-1);
            }}
          >
            {broken[src] ? (
              <div className="px-6 text-center text-[12.5px] text-white/80" onClick={(e) => e.stopPropagation()}>
                This image could not load.
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt={alt}
                draggable={false}
                onError={() => setBroken((b) => ({ ...b, [src]: true }))}
                onClick={(e) => e.stopPropagation()}
                className="max-h-full max-w-full rounded-[6px] object-contain"
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* top bar: position and close */}
      <div
        className="absolute inset-x-0 top-0 flex items-center justify-between px-3"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 10px)" }}
      >
        <span className="tnum text-[12px] text-white/80" translate="no">{many ? `${i + 1} / ${list.length}` : ""}</span>
        <button
          ref={closeBtn}
          onClick={(e) => { e.stopPropagation(); closeRef.current(); }}
          aria-label="Close"
          className="grid h-10 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          style={{ background: "rgba(255,255,255,0.14)" }}
        >
          <X size={20} weight="bold" className="text-white" />
        </button>
      </div>

      {/* arrows: on phones too, for anyone who doesn't swipe */}
      {many && (
        <>
          <Arrow side="left" disabled={i === 0} onTap={() => go(-1)} />
          <Arrow side="right" disabled={i === list.length - 1} onTap={() => go(1)} />
          <div
            className="pointer-events-none absolute inset-x-0 flex justify-center gap-1.5"
            style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 18px)" }}
          >
            {list.map((s, k) => (
              <span key={s + k} className="h-1.5 w-1.5 rounded-full" style={{ background: k === i ? "#fff" : "rgba(255,255,255,0.35)" }} />
            ))}
          </div>
        </>
      )}
    </motion.div>,
    portalRoot(),
  );
}

function Arrow({ side, disabled, onTap }: { side: "left" | "right"; disabled: boolean; onTap: () => void }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); if (!disabled) onTap(); }}
      aria-label={side === "left" ? "Previous image" : "Next image"}
      aria-disabled={disabled}
      className="absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full transition-opacity"
      style={{
        [side]: "max(env(safe-area-inset-" + side + ", 0px), 8px)",
        background: "rgba(255,255,255,0.14)",
        opacity: disabled ? 0.3 : 1,
      } as React.CSSProperties}
    >
      {side === "left" ? <CaretLeft size={18} weight="bold" className="text-white" /> : <CaretRight size={18} weight="bold" className="text-white" />}
    </button>
  );
}
