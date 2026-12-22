"use client";

import { useEffect } from "react";

// Registers the service worker so Divasya is installable (PWA / Play TWA).
//
// Never in development. The worker caches the page shell, and the shell points
// at hashed /_next/static chunks that change on every dev restart. Serve a
// stale shell once and its chunks 404, React never boots, and you get a blank
// white page that survives ordinary reloads. In dev we do the opposite: tear
// down any worker and cache a previous session left behind, so a browser that
// is already stuck recovers by itself on the next load.
export function PWARegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => {});
      if ("caches" in window) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
      }
      return;
    }

    // When a new version's worker takes over, reload once onto the new build.
    // Only if a worker was already in control: a first install needs no reload.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    const reload = () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", reload);
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.type === "divasya-updated") reload();
    });

    // Look for a new version on every launch and whenever the app comes back
    // to the front, so a phone that keeps the app open still picks it up.
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
        const check = () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {});
        };
        document.addEventListener("visibilitychange", check);
      })
      .catch(() => {});
  }, []);
  return null;
}
