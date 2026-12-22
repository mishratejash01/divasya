/**
 * Divasya motion: the iOS spring model shared by the night flows (opening,
 * Set my mood, Mood Analysis, Chandra loader, Refer and earn).
 *
 *   spring(response, damping) -> { easing, duration } for the Web Animations
 *     API, sampled from a real damped spring into a CSS linear() curve.
 *   play(el, frames, { at, spring: [r, d] | dur + ease, then, loop })
 *     `then: true` marks an element's later animation, so it never holds its
 *     start state over the element's entrance.
 *   springValue(): a per-frame spring for values driven by script (a camera).
 *   press(el): the iOS button press (scale .97 down, spring back) with a tap.
 *
 * Haptics go through lib/haptics (native Capacitor Haptics in the apps,
 * navigator.vibrate on Android browsers).
 */
import { haptic, type HapticKind } from "./haptics";

const linearOk = () =>
  typeof CSS !== "undefined" && CSS.supports("animation-timing-function", "linear(0, 1)");

const curve = (response: number, damping: number) => {
  const w0 = (2 * Math.PI) / response;
  const z = damping;
  return (t: number) => {
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  };
};

const cache = new Map<string, { easing: string; duration: number }>();

export function spring(response = 0.5, damping = 0.86) {
  const key = `${response}:${damping}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const x = curve(response, damping);
  let T = 0.1;
  for (let t = 0; t < 4; t += 1 / 240) if (Math.abs(1 - x(t)) > 0.002) T = t;
  T += 0.03;
  let out: { easing: string; duration: number };
  if (!linearOk()) out = { easing: "cubic-bezier(.2,.9,.25,1)", duration: T * 1000 };
  else {
    const n = Math.min(90, Math.ceil(T * 60));
    const pts: number[] = [];
    for (let i = 0; i <= n; i++) pts.push(i === n ? 1 : +x((i / n) * T).toFixed(4));
    out = { easing: `linear(${pts.join(", ")})`, duration: T * 1000 };
  }
  cache.set(key, out);
  return out;
}

export const EASE = {
  ios: "cubic-bezier(.32,.72,0,1)",
  out: "cubic-bezier(.22,.61,.36,1)",
  in: "cubic-bezier(.55,0,1,.45)",
  inOut: "cubic-bezier(.65,0,.35,1)",
} as const;

export type PlayOptions = {
  at?: number;
  spring?: [number, number];
  dur?: number;
  ease?: keyof typeof EASE | string;
  then?: boolean;
  loop?: boolean;
};

const running = new Set<Animation>();

export function play(el: Element, frames: Keyframe[], o: PlayOptions = {}): Animation {
  const t = o.spring
    ? spring(...o.spring)
    : { easing: (EASE as Record<string, string>)[o.ease ?? "out"] ?? o.ease ?? EASE.out, duration: o.dur ?? 400 };
  const a = el.animate(frames, {
    delay: o.at ?? 0,
    duration: t.duration,
    easing: t.easing,
    fill: o.then ? "forwards" : "both",
    iterations: o.loop ? Infinity : 1,
  });
  running.add(a);
  a.finished.then(() => running.delete(a)).catch(() => {});
  return a;
}

export function stopAll() {
  running.forEach((a) => a.cancel());
  running.clear();
}

/** A spring that follows a moving target, stepped every frame (for a camera). */
export function springValue(value: number, response = 0.6, damping = 1) {
  const s = {
    value,
    target: value,
    v: 0,
    step(dt: number) {
      const k = Math.pow((2 * Math.PI) / response, 2);
      const c = (4 * Math.PI * damping) / response;
      const acc = -k * (s.value - s.target) - c * s.v;
      s.v += acc * dt;
      s.value += s.v * dt;
      return s.value;
    },
  };
  return s;
}

/** The iOS button press. Returns a cleanup function. */
export function press(el: HTMLElement): () => void {
  const down = () => {
    haptic("light");
    play(el, [{ transform: "scale(1)" }, { transform: "scale(.97)" }], { dur: 110, ease: "ios", then: true });
  };
  const up = () => play(el, [{ transform: "scale(.97)" }, { transform: "scale(1)" }], { spring: [0.36, 0.62], then: true });
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointerleave", up);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointerleave", up);
  };
}

/** Fire a haptic after a delay (for beats inside an animation). Returns a cancel. */
export function hapticAt(kind: HapticKind, ms: number): () => void {
  const id = window.setTimeout(() => haptic(kind), ms);
  return () => window.clearTimeout(id);
}

export const reduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
