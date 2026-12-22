/**
 * The iOS app-open shared by both Set my mood dives: the space view is scaled
 * down into the button's card and grows with it, the card's rectangle clips it,
 * and its corners ease to the screen's own as it fills the screen.
 */
export type Rect = { x0: number; x1: number; y0: number; y1: number; r: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};

/** The button's rect in the overlay's own coordinates (the overlay may sit inside the phone-width frame). */
export function rectIn(overlay: HTMLElement, from: DOMRect | null): Rect {
  const o = overlay.getBoundingClientRect();
  if (!from) {
    // no button to open from: a small card in the middle
    const cx = o.width / 2, cy = o.height / 2;
    return { x0: cx - 80, x1: cx + 80, y0: cy - 22, y1: cy + 22, r: 22 };
  }
  return { x0: from.left - o.left, x1: from.right - o.left, y0: from.top - o.top, y1: from.bottom - o.top, r: from.height / 2 };
}

/** Place the space layer for open progress u (0 = the button, 1 = the whole screen). */
export function applyOpen(space: HTMLElement, dim: HTMLElement, u: number, b: Rect, w: number, h: number) {
  u = clamp01(u);
  const x0 = lerp(b.x0, 0, u), x1 = lerp(b.x1, w, u), y0 = lerp(b.y0, 0, u), y1 = lerp(b.y1, h, u);
  const sc = Math.max((x1 - x0) / w, 0.001), cy = (y0 + y1) / 2;
  const clipV = Math.max(0, h / 2 - (y1 - y0) / (2 * sc));
  const rad = lerp(b.r, 0, smooth((u - 0.82) / 0.18));
  space.style.transformOrigin = "0 0";
  space.style.transform = u >= 0.999 ? "none" : `translate(${x0}px, ${cy - (h * sc) / 2}px) scale(${sc})`;
  space.style.clipPath = u >= 0.999 ? "none" : `inset(${clipV}px 0px ${clipV}px 0px round ${rad / sc}px)`;
  space.style.opacity = String(smooth(u / 0.1));
  // Home steps back behind the opening card
  dim.style.opacity = String(0.55 * u);
}

/** Can this device draw WebGL at all? (asked once, then the test context is released) */
let glOk: boolean | null = null;
export function webglOk(): boolean {
  if (glOk !== null) return glOk;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    glOk = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    glOk = false;
  }
  return glOk;
}
