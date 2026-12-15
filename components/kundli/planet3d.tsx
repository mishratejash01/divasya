"use client";

// True 3D planets on a 2D canvas: every pixel of the disc is mapped back to a
// longitude/latitude on a tilted globe, sampled from the NASA map, and lit from
// the upper left. Rotating = changing longitude, so the surface curves around
// the limb like a real sphere. Offscreen planets are not drawn. One shared
// animation loop serves every planet on screen and stops when none are left.

import { useEffect, useRef, type CSSProperties } from "react";
import s from "./planet.module.css";

export type GrahaId = "sun" | "moon" | "mars" | "mercury" | "jupiter" | "venus" | "saturn" | "rahu" | "ketu";

const MAPS: Partial<Record<GrahaId, { src: string; speed: number }>> = {
  mercury: { src: "/planets/mercury.webp", speed: 0.10 },
  venus: { src: "/planets/venus.webp", speed: -0.07 },   // turns backwards
  mars: { src: "/planets/mars.webp", speed: 0.16 },
  jupiter: { src: "/planets/jupiter.webp", speed: 0.42 }, // fastest
  saturn: { src: "/planets/saturn.webp", speed: 0.36 },
};
const PHOTO: Partial<Record<GrahaId, string>> = { sun: "/planets/sun.webp", moon: "/planets/moon.webp" };

const TILT = 0.38; // axis tilt towards the viewer, radians
const LIGHT = (() => { const v = [-0.5, -0.55, 0.67]; const n = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / n); })();

type Tex = { w: number; h: number; d: Uint8ClampedArray };
const textures: Partial<Record<GrahaId, Promise<Tex | null>>> = {};
function loadTex(id: GrahaId): Promise<Tex | null> {
  const have = textures[id];
  if (have) return have;
  const p = new Promise<Tex | null>((res) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
        const x = c.getContext("2d");
        if (!x) return res(null);
        x.drawImage(img, 0, 0);
        res({ w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data });
      } catch { res(null); }
    };
    img.onerror = () => res(null);
    img.src = MAPS[id]!.src;
  });
  textures[id] = p;
  return p;
}

// per-size lookup: for each disc pixel, its latitude, longitude, light and edge alpha
type Table = { idx: Int32Array; lat: Float32Array; lon: Float32Array; lit: Float32Array; a: Float32Array; n: number };
const tables: Record<number, Table> = {};
function table(N: number): Table {
  if (tables[N]) return tables[N];
  const idx: number[] = [], lat: number[] = [], lon: number[] = [], lit: number[] = [], a: number[] = [];
  const r = N / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (x + 0.5 - r) / r, ny = (y + 0.5 - r) / r, d2 = nx * nx + ny * ny;
    if (d2 > 1.02) continue;
    const nz = Math.sqrt(Math.max(0, 1 - d2));
    const yt = ny * Math.cos(TILT) - nz * Math.sin(TILT);
    const zt = ny * Math.sin(TILT) + nz * Math.cos(TILT);
    idx.push((y * N + x) * 4);
    lat.push(Math.asin(Math.max(-1, Math.min(1, -yt))));
    lon.push(Math.atan2(nx, zt));
    const lambert = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    lit.push(0.16 + 0.95 * Math.pow(lambert, 0.85) + 0.18 * Math.pow(nz, 6)); // ambient + diffuse + soft centre lift
    a.push(Math.max(0, Math.min(1, (1 - Math.sqrt(d2)) * r * 1.2)));             // antialiased edge
  }
  return (tables[N] = {
    idx: Int32Array.from(idx), lat: Float32Array.from(lat), lon: Float32Array.from(lon),
    lit: Float32Array.from(lit), a: Float32Array.from(a), n: idx.length,
  });
}

type Live = {
  ctx: CanvasRenderingContext2D; out: ImageData; t: Table; id: GrahaId;
  rot: number; visible: boolean; tex: Tex | null; fast: { current: boolean };
};
const live = new Set<Live>();
let raf = 0;
let last = 0;

function draw(p: Live) {
  const { t, out, tex } = p;
  if (!tex) return;
  const o = out.data, td = tex.d, tw = tex.w, th = tex.h, TAU = Math.PI * 2;
  for (let i = 0; i < t.n; i++) {
    let u = (t.lon[i] + p.rot) / TAU; u -= Math.floor(u);
    const v = 0.5 - t.lat[i] / Math.PI;
    const sIdx = ((Math.min(th - 1, (v * th) | 0) * tw) + ((u * tw) | 0)) * 4;
    const k = t.idx[i], l = t.lit[i];
    o[k] = Math.min(255, td[sIdx] * l); o[k + 1] = Math.min(255, td[sIdx + 1] * l); o[k + 2] = Math.min(255, td[sIdx + 2] * l);
    o[k + 3] = 255 * t.a[i];
  }
  p.ctx.putImageData(out, 0, 0);
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const p of live) {
    if (!p.visible || !p.tex) continue;
    p.rot += (MAPS[p.id]?.speed ?? 0.1) * dt * (p.fast.current ? 2.6 : 1);
    draw(p);
  }
  raf = live.size ? requestAnimationFrame(frame) : 0;
}
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function startLoop() {
  if (raf || reducedMotion()) return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

/** One graha as a real, slowly turning globe. `fast` spins the chosen one quicker. */
export function Planet3D({ id, size, fast = false, className }: { id: GrahaId; size: number; fast?: boolean; className?: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const fastRef = useRef(fast);
  useEffect(() => { fastRef.current = fast; }, [fast]);
  const is3d = !!MAPS[id];

  useEffect(() => {
    if (!is3d) return;
    const cv = cvRef.current;
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const N = Math.max(8, Math.round(size * dpr));
    cv.width = cv.height = N;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const p: Live = { ctx, out: ctx.createImageData(N, N), t: table(N), id, rot: Math.random() * 6.28, visible: true, tex: null, fast: fastRef };
    let alive = true;
    loadTex(id).then((tex) => { if (!alive) return; p.tex = tex; draw(p); });
    const io = new IntersectionObserver(([e]) => { p.visible = e.isIntersecting; });
    io.observe(cv);
    live.add(p);
    startLoop();
    return () => { alive = false; io.disconnect(); live.delete(p); };
  }, [id, size, is3d]);

  const style = { "--s": `${size}px` } as CSSProperties;
  const photo = PHOTO[id];
  return (
    <span className={[s.gr, s[id], className].filter(Boolean).join(" ")} style={style} aria-hidden="true">
      {is3d
        ? <canvas ref={cvRef} className={s.cv} />
        : <span className={s.sph} style={photo ? { backgroundImage: `url(${photo}?v=2)` } : undefined} />}
    </span>
  );
}
