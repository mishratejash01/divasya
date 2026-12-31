"use client";

// Mounted once in app-shell: draws whatever lib/feel's show* calls ask for,
// in a portal inside the app frame. Full-screen moments show one at a time, in
// order; the compact capsules (+N, the daily line) stack at the top.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { onFeelOverlay, type FeelOverlay } from "@/lib/feel";
import { portalRoot } from "../portal-root";
import { Moment } from "./moment";
import { DayBanner, PunyaToast } from "./punya-toast";
import s from "./feel.module.css";

type Big = Extract<FeelOverlay, { kind: "moment" }>;
type Small = Extract<FeelOverlay, { kind: "toast" }>;
type Banner = Extract<FeelOverlay, { kind: "banner" }>;

export function FeelHost() {
  const [queue, setQueue] = useState<Big[]>([]);
  const [toasts, setToasts] = useState<Small[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setRoot(portalRoot());
    return onFeelOverlay((o) => {
      if (o.kind === "toast") setToasts((t) => [...t.slice(-2), o]);
      else if (o.kind === "banner") setBanner(o);
      else setQueue((q) => [...q, o]);
    });
  }, []);

  if (!root) return null;
  const top = queue[0];
  const showBanner = banner && !top;

  return createPortal(
    <>
      {top && <Moment key={top.id} spec={top.spec} onDone={() => setQueue((q) => q.filter((x) => x.id !== top.id))} />}
      {(showBanner || toasts.length > 0) && (
        <div className={s.stack} aria-live="polite">
          {showBanner && <DayBanner key={banner.id} text={banner.text} onDone={() => setBanner((b) => (b?.id === banner.id ? null : b))} />}
          {toasts.map((t) => (
            <PunyaToast key={t.id} amount={t.amount} dir={t.dir} reason={t.reason} onDone={() => setToasts((all) => all.filter((x) => x.id !== t.id))} />
          ))}
        </div>
      )}
    </>,
    root,
  );
}
