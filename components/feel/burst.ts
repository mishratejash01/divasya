// Shared by the moments: the count-up. Returns a cancel.
import { haptic } from "@/lib/haptics";
import { countAt } from "@/lib/feel-core";

/**
 * Count a number up into an element (ease-out), with up to `ticks` light
 * haptics on the way. `format` writes each value.
 */
export function countUp(el: HTMLElement, amount: number, o: { dur?: number; ticks?: number; format?: (n: number) => string; onEnd?: () => void } = {}): () => void {
  const fmt = o.format ?? ((n: number) => n.toLocaleString("en-IN"));
  const D = o.dur ?? Math.min(1000, 520 + amount * 18);
  const maxTicks = o.ticks ?? 0;
  const every = Math.max(1, Math.ceil(amount / Math.max(1, maxTicks + 1)));
  let raf = 0, start: number | null = null, ticks = 0, lastStep = 0;
  el.textContent = fmt(0);
  const step = (ts: number) => {
    if (start === null) start = ts;
    const p = Math.min(1, (ts - start) / D);
    const v = countAt(amount, p);
    el.textContent = fmt(v);
    const n = Math.floor(v / every);
    if (n > lastStep) { lastStep = n; if (ticks < maxTicks && p < 1) { ticks++; haptic("light"); } }
    if (p < 1) { raf = requestAnimationFrame(step); return; }
    o.onEnd?.();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
