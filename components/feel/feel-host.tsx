"use client";

// Mounted once in app-shell: draws whatever lib/feel's show* calls ask for,
// in a portal inside the app frame. Full-screen moments show one at a time, in
// order; the small +N Punya toasts stack; one daily banner and one petal fall
// at a time.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { onFeelOverlay, type FeelOverlay } from "@/lib/feel";
import { portalRoot } from "../portal-root";
import { Moment } from "./moment";
import { PunyaToast } from "./punya-toast";
import { DayBanner, PetalFall } from "./small";
import s from "./feel.module.css";

type Big = Extract<FeelOverlay, { kind: "moment" }>;
type Small = Extract<FeelOverlay, { kind: "toast" }>;
type Banner = Extract<FeelOverlay, { kind: "banner" }>;
type Fall = Extract<FeelOverlay, { kind: "fall" }>;

export function FeelHost() {
  const [queue, setQueue] = useState<Big[]>([]);
  const [toasts, setToasts] = useState<Small[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [fall, setFall] = useState<Fall | null>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setRoot(portalRoot());
    return onFeelOverlay((o) => {
      if (o.kind === "toast") setToasts((t) => [...t.slice(-2), o]);
      else if (o.kind === "banner") setBanner(o);
      else if (o.kind === "fall") setFall(o);
      else setQueue((q) => [...q, o]);
    });
  }, []);

  if (!root) return null;
  const top = queue[0];

  return createPortal(
    <>
      {fall && <PetalFall key={fall.id} particles={fall.particles} onDone={() => setFall((f) => (f?.id === fall.id ? null : f))} />}
      {top && <Moment key={top.id} spec={top.spec} onDone={() => setQueue((q) => q.filter((x) => x.id !== top.id))} />}
      {banner && !top && <DayBanner key={banner.id} text={banner.text} onDone={() => setBanner((b) => (b?.id === banner.id ? null : b))} />}
      {toasts.length > 0 && (
        <div className={s.toasts} aria-live="polite">
          {toasts.map((t) => (
            <PunyaToast key={t.id} amount={t.amount} onDone={() => setToasts((all) => all.filter((x) => x.id !== t.id))} />
          ))}
        </div>
      )}
    </>,
    root,
  );
}
