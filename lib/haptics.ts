// Haptics that feel like iOS on both platforms.
//
// Inside the app (Capacitor) this uses the native engine: the Taptic Engine on
// iPhone, the system haptics on Android. In a mobile browser it falls back to
// navigator.vibrate (Android only; iOS browsers have no vibration).
//
// A haptic is named by what it means, as iOS names them:
//   "light" | "medium" | "heavy"    a tap of that weight (impact)
//   "selection"                     a picker or switch moving one step
//   "success" | "warning" | "error" the outcome of an action (notification)
// Older calls pass a number (a weight) or a vibration pattern ([on, off, on, ...]
// in ms), and keep working:
//   up to 8 is an ordinary tap (light, as iOS gives a button), up to 14 medium,
//   above heavy; a short double pulse (two taps of 20 ms or less) is a
//   confirmation and plays as the native success pattern.

//
// Every haptic respects the Vibration switch (Account, Settings). The app-wide
// light tap (tapHaptic, from the pointerdown handler in app-shell) plays once
// per touch: a component's own tap haptic just after it is not felt twice, and
// the global tap stays quiet when a component already played one.

import { feelSettings } from "./feel-settings";
import { suppressedByTap, TAP_THROTTLE_MS } from "./feel-core";

export type HapticKind = "light" | "medium" | "heavy" | "selection" | "success" | "warning" | "error";
export type HapticInput = HapticKind | number | number[];

let lastAt = 0;      // the last haptic that played, from anywhere
let lastTapAt = -1e9; // the last app-wide tap

type CapGlobal = { isNativePlatform?: () => boolean };
const isNative = () => {
  try { return !!(globalThis as unknown as { Capacitor?: CapGlobal }).Capacitor?.isNativePlatform?.(); } catch { return false; }
};

// the plugin is loaded once, on first use, and only inside the app
let plugin: Promise<typeof import("@capacitor/haptics") | null> | null = null;
const load = () => (plugin ??= import("@capacitor/haptics").catch(() => null));

const weight = (n: number): "light" | "medium" | "heavy" => (n <= 8 ? "light" : n <= 14 ? "medium" : "heavy");

// what navigator.vibrate plays for each kind (Android browsers)
const VIBRATE: Record<HapticKind, number | number[]> = {
  light: 10, medium: 18, heavy: 30, selection: 6,
  success: [12, 70, 18], warning: [18, 90, 18], error: [24, 60, 24, 60, 24],
};

// the native engine; if this installed app was built before the plugin was added,
// the call fails, and the old vibration plays instead (Android keeps its feedback)
async function native(kind: HapticKind) {
  try { await nativeOnly(kind); } catch { try { navigator.vibrate?.(VIBRATE[kind]); } catch {} }
}
async function nativeOnly(kind: HapticKind) {
  const m = await load();
  if (!m) throw new Error("haptics plugin unavailable");
  const { Haptics, ImpactStyle, NotificationType } = m;
  switch (kind) {
    case "light": return Haptics.impact({ style: ImpactStyle.Light });
    case "medium": return Haptics.impact({ style: ImpactStyle.Medium });
    case "heavy": return Haptics.impact({ style: ImpactStyle.Heavy });
    case "selection": return Haptics.selectionStart().then(() => Haptics.selectionChanged()).then(() => Haptics.selectionEnd());
    case "success": return Haptics.notification({ type: NotificationType.Success });
    case "warning": return Haptics.notification({ type: NotificationType.Warning });
    case "error": return Haptics.notification({ type: NotificationType.Error });
  }
}

/** The app-wide tap on pointerdown. Skipped when a haptic just played. */
export function tapHaptic(kind: "light" | "selection" = "light") {
  const now = Date.now();
  if (now - lastAt < TAP_THROTTLE_MS) return;
  if (!feelSettings().vibration) return;
  lastTapAt = now;
  lastAt = now;
  try {
    if (isNative()) void native(kind);
    else navigator.vibrate?.(VIBRATE[kind]);
  } catch { /* a nicety */ }
}

export function haptic(input: HapticInput = "medium") {
  try {
    if (!feelSettings().vibration) return;
    if (Array.isArray(input) && input.length === 3 && input[0] <= 20 && input[2] <= 20) input = "success";
    const now = Date.now();
    // a single tap right after the app-wide tap was already felt
    const single: HapticKind | null = typeof input === "string" ? input
      : typeof input === "number" ? weight(input)
      : input.length === 1 ? "light" : null;
    if (single && suppressedByTap(single, now, lastTapAt)) return;
    lastAt = now;
    if (Array.isArray(input)) {
      // a vibration pattern: [on, off, on, ...]. Natively, each "on" becomes a tap
      // whose weight follows its length, played at the same moments.
      if (!isNative()) { navigator.vibrate?.(input); return; }
      let at = 0;
      input.forEach((ms, i) => {
        if (i % 2 === 0) { const k = ms >= 150 ? "heavy" : ms >= 40 ? "medium" : "light"; setTimeout(() => { void native(k); }, at); }
        at += ms;
      });
      return;
    }
    const kind: HapticKind = typeof input === "number" ? weight(input) : input;
    if (isNative()) { void native(kind); return; }
    navigator.vibrate?.(VIBRATE[kind]);
  } catch {
    /* haptics are a nicety: never let them break a tap */
  }
}
