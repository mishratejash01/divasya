"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { springValue, reduced } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { applyOpen, rectIn, smooth } from "./app-open";
import s from "./space-dive.module.css";

/**
 * Set my mood without WebGL (design-preview/incoming/zoom-out-v2-flat.html):
 * the same iOS app-open, then a 2D dive: still stars, and India's night lights
 * on a small dark globe that grows until the camera settles over Varanasi,
 * where one white point appears with its ripple. No labels, no orbit lines.
 * With reduced motion the card simply fades in on the final frame.
 */
type Props = { from: DOMRect | null; onDone: () => void };

// Varanasi inside /earth/india_night.jpg (60E..100E, 0..40N)
const VU = (83.0 - 60) / 40, VV = (40 - 25.3) / 40;
const T_OPEN = 0.28, T_ZOOM = 0.9, T_ZOOM_END = 3.4, T_PIN = 3.3, T_END = T_PIN + 1.5;

export function SpaceDiveFlat({ from, onDone }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  useLayoutEffect(() => { cb.current = onDone; });
  const fromRef = useRef(from);

  useEffect(() => {
    const root = rootRef.current!, dim = dimRef.current!, space = spaceRef.current!, stars = starsRef.current!;
    const disc = discRef.current!, img = imgRef.current!, pin = pinRef.current!;
    const still = reduced();
    const b = rectIn(root, fromRef.current);
    const open = springValue(0, 0.55, 0.92);
    let alive = true, raf = 0, last = 0, clock = 0, ready = false, finished = false;
    let medium = false, success = false, sw = 0, sh = 0;

    function drawStars(w: number, h: number) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      stars.width = Math.round(w * dpr); stars.height = Math.round(h * dpr);
      const x = stars.getContext("2d");
      if (!x) return;
      x.fillStyle = "#000"; x.fillRect(0, 0, stars.width, stars.height);
      for (let i = 0; i < 420; i++) {
        const m = Math.pow(Math.random(), 3.2);
        x.fillStyle = `rgba(${Math.round(200 + 55 * m)},${Math.round(205 + 50 * m)},255,${0.25 + 0.75 * m})`;
        const r = (0.5 + m * 0.9) * dpr;
        x.beginPath(); x.arc(Math.random() * stars.width, Math.random() * stars.height, r, 0, Math.PI * 2); x.fill();
      }
    }

    function finish() {
      if (finished || !alive) return;
      finished = true;
      cb.current();
    }

    function render(t: number) {
      const w = root.clientWidth, h = root.clientHeight;
      if (w !== sw || h !== sh) { sw = w; sh = h; drawStars(w, h); }
      applyOpen(space, dim, still ? 1 : open.value, b, w, h);

      // the globe: a disc of India's lights, growing about Varanasi until it covers the screen
      const D0 = Math.min(w, h) * 0.42, Z1 = (2.6 * Math.max(w, h)) / D0;
      const k = still ? 1 : smooth((t - T_ZOOM) / (T_ZOOM_END - T_ZOOM));
      const z = Math.exp(Math.log(Z1) * k);
      // the disc's centre moves so that Varanasi ends at the screen's centre
      const cx0 = w / 2, cy0 = h * 0.46;
      const px = cx0 + (VU - 0.5) * D0 * (1 - k), py = cy0 + (VV - 0.5) * D0 * (1 - k) + (h * 0.5 - cy0) * k;
      // sized, not scaled, so the lights stay sharp as the globe grows
      const D = D0 * z;
      disc.style.width = disc.style.height = `${D}px`;
      disc.style.left = `${px - D * VU}px`;
      disc.style.top = `${py - D * VV}px`;
      disc.style.borderRadius = `${50 * (1 - smooth((k - 0.7) / 0.3))}%`;

      // the city
      pin.style.transform = `translate(${px}px, ${py}px)`;
      const pinA = still ? 1 : smooth((t - T_PIN) / 0.4);
      pin.style.opacity = String(pinA);
      pin.classList.toggle(s.on, pinA > 0.05);
    }

    function loop(now: number) {
      raf = 0;
      if (!alive || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (ready) {
        clock += dt;
        if (still) {
          if (!success) { success = true; haptic("success"); }
          render(clock);
          if (clock >= 1.6) { finish(); return; }
        } else {
          open.target = clock >= T_OPEN ? 1 : 0;
          open.step(dt);
          if (!medium && clock >= T_OPEN) { medium = true; haptic("medium"); }
          if (!success && clock >= T_PIN) { success = true; haptic("success"); }
          render(clock);
          if (clock >= T_END) { finish(); return; }
        }
      }
      raf = requestAnimationFrame(loop);
    }

    const onVis = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf && alive && !finished) { last = 0; raf = requestAnimationFrame(loop); }
    };
    document.addEventListener("visibilitychange", onVis);
    const onTap = () => { if (ready && clock > T_OPEN + 0.6) finish(); };
    root.addEventListener("pointerdown", onTap);

    if (still) {
      root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "both" });
    }

    const go = () => { if (!alive) return; ready = true; last = 0; if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
    img.decode().then(go, () => { if (img.complete && img.naturalWidth) go(); else finish(); });
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      root.removeEventListener("pointerdown", onTap);
    };
  }, []);

  return (
    <div ref={rootRef} className={s.root} aria-hidden="true">
      <div ref={dimRef} className={s.dim} />
      <div ref={spaceRef} className={s.space}>
        <canvas ref={starsRef} className={s.stars} />
        <div ref={discRef} className={s.globeDisc}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={imgRef} src="/earth/india_night.jpg" alt="" />
        </div>
        <div className={s.vignette} />
        <div ref={pinRef} className={s.pin}><b /><i /></div>
      </div>
    </div>
  );
}
