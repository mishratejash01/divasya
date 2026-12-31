"use client";

// Mounted once in app-shell: draws whatever lib/feel's show* calls ask for,
// in a portal inside the app frame. Payments and wins show one at a time, in
// order; the small +N Punya toasts stack.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { onFeelOverlay, type FeelOverlay } from "@/lib/feel";
import { portalRoot } from "../portal-root";
import { PaymentSuccess } from "./payment-success";
import { PunyaWon } from "./punya-won";
import { PunyaToast } from "./punya-toast";
import s from "./feel.module.css";

type Big = Extract<FeelOverlay, { kind: "payment" | "won" }>;
type Small = Extract<FeelOverlay, { kind: "toast" }>;

export function FeelHost() {
  const [queue, setQueue] = useState<Big[]>([]);
  const [toasts, setToasts] = useState<Small[]>([]);
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setRoot(portalRoot());
    return onFeelOverlay((o) => {
      if (o.kind === "toast") setToasts((t) => [...t.slice(-2), o]);
      else setQueue((q) => [...q, o]);
    });
  }, []);

  if (!root) return null;
  const top = queue[0];
  const finish = (o: Big) => {
    setQueue((q) => q.filter((x) => x.id !== o.id));
    if (o.kind === "payment") o.onDone?.();
  };

  return createPortal(
    <>
      {top?.kind === "payment" && <PaymentSuccess key={top.id} amount={top.amount} title={top.title} onDone={() => finish(top)} />}
      {top?.kind === "won" && <PunyaWon key={top.id} amount={top.amount} title={top.title} onDone={() => finish(top)} />}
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
