// The moments' particles: marigold and rose petals, white lotus petals, whole
// painted flowers, grains of akshat, turning coins, stars. Each is drawn on a
// canvas that covers the screen, with simple real physics: gravity to a
// terminal speed, a slow side drift, a tumble (the petal turns edge-on as it
// falls), and depth: a far petal is smaller, slower and fainter than a near one.
import type { MomentParticle } from "@/lib/feel";

/** White and soft saffron (no gold): the lotus petals already used in the app. */
export const PETALS = ["#FFFFFF", "#FFFFFF", "#FFE2C6", "#FFC896"];
const MARIGOLD = ["#F28C1B", "#F7A531", "#E9731A", "#FFB347", "#F59A23"];
const ROSE = ["#B3123B", "#C8204A", "#9E0F33", "#D63A5E"];
const AKSHAT = ["#FFF7E8", "#F6E7C8", "#FFFDF6"];
const COIN = ["#FFC896", "#F4A764", "#FFD9B0"];
const STAR = ["#FFFFFF", "#FFFFFF", "#FFE2C6"];

type P = {
  kind: MomentParticle; x: number; y: number; vx: number; vy: number;
  z: number; size: number; rot: number; spin: number; flip: number; flipV: number;
  sway: number; swayF: number; phase: number; color: string; born: number; life: number;
  img?: HTMLImageElement;
};

// whole painted flowers, loaded once
const IMGS: Record<string, HTMLImageElement> = {};
function img(src: string): HTMLImageElement | undefined {
  if (typeof Image === "undefined") return undefined;
  if (!IMGS[src]) { const i = new Image(); i.decoding = "async"; i.src = src; IMGS[src] = i; }
  return IMGS[src];
}
const FLOWER_SRC = ["/mandir/flowers/marigold.webp", "/mandir/flowers/marigold.webp", "/mandir/flowers/rose.webp"];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export type FieldOptions = {
  /** how many falling particles over the whole run, per kind (scaled by screen width) */
  density?: number;
  /** ms during which new ones keep arriving */
  spawnFor?: number;
  /** where a burst (coins, starburst) comes from, in canvas pixels */
  origin?: { x: number; y: number };
  /** a gentler, sparser fall (the journey day) */
  gentle?: boolean;
};

/** Run the particles; returns a stop. */
export function particleField(fx: HTMLCanvasElement, kinds: readonly MomentParticle[], o: FieldOptions = {}): () => void {
  const ctx = fx.getContext("2d");
  if (!ctx || !kinds.length) return () => {};
  const W = fx.clientWidth, H = fx.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(1.6, Math.max(0.8, W / 390));
  const spawnFor = o.spawnFor ?? 3200;
  const origin = o.origin ?? { x: W / 2, y: H * 0.36 };
  const ps: P[] = [];

  // falling kinds arrive over spawnFor ms; bursts leave at once; stars stay
  const queue: { at: number; kind: MomentParticle }[] = [];
  for (const k of kinds) {
    if (k === "stars") {
      const n = Math.round(46 * scale);
      for (let i = 0; i < n; i++) ps.push(star(W, H));
      continue;
    }
    if (k === "coins" || k === "starburst") {
      const n = Math.round((k === "coins" ? 18 : 34) * scale);
      for (let i = 0; i < n; i++) ps.push(burst(k, origin, i, n));
      continue;
    }
    const base = k === "flowers" ? 5 : k === "akshat" ? 34 : k === "rose" ? 18 : 26;
    const n = Math.round(base * scale * (o.density ?? 1) * (o.gentle ? 0.6 : 1));
    for (let i = 0; i < n; i++) queue.push({ at: Math.random() * spawnFor, kind: k });
  }
  queue.sort((a, b) => a.at - b.at);

  let raf = 0, start: number | null = null, last = 0;
  const step = (ts: number) => {
    if (start === null) { start = ts; last = ts; }
    const t = ts - start, dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    while (queue.length && queue[0].at <= t) ps.push(fall(queue.shift()!.kind, W, t, !!o.gentle));
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const p of ps) {
      if (p.life && t - p.born > p.life) continue;
      if (p.kind !== "stars" && p.y > H + 40) continue;
      alive++;
      move(p, dt, t);
      draw(ctx, p, t);
    }
    ctx.globalAlpha = 1;
    if (alive > 0 || queue.length) { raf = requestAnimationFrame(step); return; }
    ctx.clearRect(0, 0, W, H);
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
}

function fall(kind: MomentParticle, W: number, t: number, gentle: boolean): P {
  const z = rnd(0.35, 1);
  const flower = kind === "flowers";
  const size = flower ? rnd(22, 38) * z : kind === "akshat" ? rnd(2.4, 3.4) * z + 1 : rnd(6, 11) * z + 2;
  return {
    kind, x: rnd(-0.05, 1.05) * W, y: -20 - rnd(0, 40), z, size,
    vx: rnd(-12, 12), vy: rnd(10, 40),
    rot: rnd(0, Math.PI * 2), spin: rnd(-1.6, 1.6) * (kind === "akshat" ? 3 : 1),
    flip: rnd(0, Math.PI * 2), flipV: rnd(1.6, 3.6) * (flower ? 0.3 : 1),
    sway: rnd(14, 34) * z * (gentle ? 0.7 : 1), swayF: rnd(0.6, 1.3), phase: rnd(0, Math.PI * 2),
    color: kind === "marigold" ? pick(MARIGOLD) : kind === "rose" ? pick(ROSE) : kind === "akshat" ? pick(AKSHAT) : pick(PETALS),
    born: t, life: 0,
    img: flower ? img(pick(FLOWER_SRC)) : undefined,
  };
}

function burst(kind: MomentParticle, o: { x: number; y: number }, i: number, n: number): P {
  const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
  const sp = kind === "coins" ? rnd(260, 520) : rnd(180, 420);
  const z = rnd(0.5, 1);
  return {
    kind, x: o.x, y: o.y, z, size: (kind === "coins" ? rnd(5, 8) : rnd(4, 8)) * z + 1,
    vx: Math.cos(a) * sp * 0.8, vy: Math.sin(a) * sp - (kind === "coins" ? 260 : 120),
    rot: a, spin: rnd(-4, 4), flip: rnd(0, 6), flipV: rnd(5, 9), sway: 0, swayF: 0, phase: 0,
    color: kind === "coins" ? pick(COIN) : pick(STAR), born: 0, life: kind === "coins" ? 0 : rnd(1300, 2100),
  };
}

function star(W: number, H: number): P {
  const z = rnd(0.3, 1);
  return {
    kind: "stars", x: rnd(0, W), y: rnd(0, H * 0.72), z, size: rnd(0.6, 1.8) * z + 0.4,
    vx: 0, vy: 0, rot: 0, spin: 0, flip: 0, flipV: 0, sway: 0, swayF: rnd(0.5, 1.6), phase: rnd(0, Math.PI * 2),
    color: pick(STAR), born: 0, life: 0,
  };
}

function move(p: P, dt: number, t: number) {
  if (p.kind === "stars") return;
  if (p.kind === "coins" || p.kind === "starburst") {
    // thrown up and out, then gravity takes them; air slows the sideways throw
    const drag = Math.exp(-(p.kind === "coins" ? 1.2 : 2.6) * dt);
    p.vx *= drag;
    p.vy = p.vy * (p.kind === "coins" ? 1 : drag) + (p.kind === "coins" ? 980 : 160) * dt;
  } else {
    // falling to a terminal speed that depends on depth and weight
    const term = (p.kind === "akshat" ? 190 : p.kind === "flowers" ? 120 : 70) * (0.55 + p.z * 0.6);
    p.vy += (term - p.vy) * Math.min(1, dt * 1.6);
    p.vx += (Math.sin(t / 1000 * p.swayF + p.phase) * p.sway - p.vx) * Math.min(1, dt * 1.2);
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.rot += p.spin * dt; p.flip += p.flipV * dt;
}

function draw(ctx: CanvasRenderingContext2D, p: P, t: number) {
  if (p.kind === "stars") {
    // a slow twinkle; the brighter ones carry a small cross of light
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t / 1000 * p.swayF * 2 + p.phase));
    ctx.globalAlpha = Math.min(1, tw * (0.35 + p.z * 0.65) * Math.min(1, t / 700));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    if (p.size > 1.5) fourPoint(ctx, p.x, p.y, p.size * 3, 0);
    return;
  }
  const fade = p.life ? Math.max(0, 1 - Math.pow((t - p.born) / p.life, 2)) : 1;
  ctx.globalAlpha = (0.5 + p.z * 0.5) * fade;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  // the tumble: a petal seen turning shows less of its face
  const face = Math.cos(p.flip);
  ctx.scale(1, p.kind === "flowers" ? 0.8 + 0.2 * Math.abs(face) : Math.max(0.18, Math.abs(face)));
  const s = p.size;
  ctx.fillStyle = p.color;
  switch (p.kind) {
    case "flowers":
      if (p.img?.complete && p.img.naturalWidth) ctx.drawImage(p.img, -s, -s, s * 2, s * 2);
      break;
    case "marigold": {
      // a marigold petal: narrow at the base, a ruffled rounded top
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.quadraticCurveTo(-s * 0.85, s * 0.1, -s * 0.62, -s * 0.55);
      ctx.quadraticCurveTo(-s * 0.42, -s * 0.95, -s * 0.2, -s * 0.7);
      ctx.quadraticCurveTo(0, -s * 1.02, s * 0.2, -s * 0.7);
      ctx.quadraticCurveTo(s * 0.42, -s * 0.95, s * 0.62, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.85, s * 0.1, 0, s * 0.9);
      ctx.fill();
      // a darker vein down the middle
      ctx.globalAlpha *= 0.35;
      ctx.strokeStyle = "#B4470A"; ctx.lineWidth = Math.max(0.5, s * 0.08);
      ctx.beginPath(); ctx.moveTo(0, s * 0.8); ctx.lineTo(0, -s * 0.55); ctx.stroke();
      break;
    }
    case "rose":
      // a rose petal: a broad cup with a soft dip at the top
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.05, s * 0.5, -s * 0.95, -s * 0.85, -s * 0.15, -s * 0.72);
      ctx.quadraticCurveTo(0, -s * 0.55, s * 0.15, -s * 0.72);
      ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.05, s * 0.5, 0, s * 0.85);
      ctx.fill();
      break;
    case "akshat":
      // a grain of rice
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case "coins":
      // a coin seen turning: an ellipse whose width follows the spin, with its rim
      ctx.beginPath(); ctx.ellipse(0, 0, s * Math.max(0.2, Math.abs(Math.cos(p.flip * 1.3))), s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha *= 0.5; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 0.8; ctx.stroke();
      break;
    case "starburst":
      fourPoint(ctx, 0, 0, s * 1.6, 1);
      break;
    default:
      // a lotus petal: pointed at both ends
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(0, -s * 0.62, s, 0);
      ctx.quadraticCurveTo(0, s * 0.62, -s, 0);
      ctx.fill();
  }
  ctx.restore();
}

/** A four-pointed star of thin light. */
function fourPoint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, solid: number) {
  ctx.beginPath();
  const w = r * (solid ? 0.28 : 0.12);
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + w, y - w, x + r, y);
  ctx.quadraticCurveTo(x + w, y + w, x, y + r); ctx.quadraticCurveTo(x - w, y + w, x - r, y);
  ctx.quadraticCurveTo(x - w, y - w, x, y - r);
  ctx.fill();
}
