// Shared by the reward overlays: the petal burst (the same lotus petals as the
// Refer and earn scratch card) and the count-up. Both return a cancel.
import { haptic } from "@/lib/haptics";
import { countAt } from "@/lib/feel-core";

/** White and soft saffron (no gold). */
export const PETALS = ["#FFFFFF", "#FFFFFF", "#FFE2C6", "#FFC896"];

export type BurstOptions = { count?: number; speed?: number; colors?: string[]; coins?: boolean; life?: number };

/**
 * A burst of petals (or, with coins, small round discs mixed in) from a point
 * on a canvas that covers the area. The canvas is sized here.
 */
export function petalBurst(fx: HTMLCanvasElement, ox: number, oy: number, o: BurstOptions = {}): () => void {
  const ctx = fx.getContext("2d");
  if (!ctx) return () => {};
  const W = fx.clientWidth, H = fx.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const N = o.count ?? 28, base = o.speed ?? 170, colors = o.colors ?? PETALS, life = o.life ?? 900;
  const ps = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const sp = base + Math.random() * base * 1.1;
    return {
      x: ox + Math.cos(a) * 10, y: oy + Math.sin(a) * 6,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.75 - 50,
      rot: a, spin: (Math.random() - 0.5) * 7,
      size: 3.2 + Math.random() * 3.6,
      life: life * (0.66 + Math.random() * 0.34),
      color: colors[i % colors.length],
      coin: !!o.coins && i % 3 === 0,
    };
  });
  let raf = 0, start: number | null = null, last = 0;
  const step = (ts: number) => {
    if (start === null) { start = ts; last = ts; }
    const t = ts - start, dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    ctx.clearRect(0, 0, W, H);
    const drag = Math.exp(-3.4 * dt);
    for (const p of ps) {
      if (t > p.life) continue;
      p.vx *= drag; p.vy = p.vy * drag + 170 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      const k = t / p.life;
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.beginPath();
      if (p.coin) {
        // a coin seen turning: an ellipse whose width follows the spin
        ctx.ellipse(0, 0, p.size * Math.max(0.25, Math.abs(Math.cos(p.rot * 2))), p.size, 0, 0, Math.PI * 2);
      } else {
        // a lotus petal: pointed at both ends
        ctx.moveTo(-p.size, 0);
        ctx.quadraticCurveTo(0, -p.size * 0.62, p.size, 0);
        ctx.quadraticCurveTo(0, p.size * 0.62, -p.size, 0);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (t < life + 40) { raf = requestAnimationFrame(step); return; }
    ctx.clearRect(0, 0, W, H);
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
}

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
