// ============================================================================
//  The pure part of the app's "feel" layer (lib/feel.ts): which haptic and
//  which sound each event plays, the stored settings and their defaults, and
//  which touch on which element gets the light tap. No DOM, no audio, so the
//  rules are unit tested (tests/feel.test.ts).
// ============================================================================

import type { HapticKind } from "./haptics";

export type FeelEvent =
  | "tap" | "select" | "toggle" | "refresh" | "longpress"
  | "success" | "error" | "warning"
  | "paymentDone" | "punyaWon" | "punyaEarned"
  | "reportReady" | "posted" | "bookingConfirmed"
  | "diyaLit" | "milestone" | "blessing" | "storyDone" | "countTick" | "verdict";

/** The sounds the layer can play. All synthesized at runtime except "bell",
 *  the temple bell already in lib/sound.ts. */
export type FeelSound = "chime" | "coins" | "click" | "low" | "bell" | "whoosh" | "sparkle" | "coinFlick" | "coinLand";

export type FeelPattern = { haptic: HapticKind | null; sound: FeelSound | null; voice?: boolean };

export const FEEL_EVENTS: readonly FeelEvent[] = [
  "tap", "select", "toggle", "refresh", "longpress",
  "success", "error", "warning",
  "paymentDone", "punyaWon", "punyaEarned",
  "reportReady", "posted", "bookingConfirmed",
  "diyaLit", "milestone", "blessing", "storyDone", "countTick", "verdict",
];

/**
 * Event → feel. Ordinary touches are silent (a sound on every tap tires the
 * ear); sounds are kept for outcomes, the moments that deserve them.
 */
export const FEEL_MAP: Readonly<Record<FeelEvent, FeelPattern>> = {
  tap:              { haptic: "light",     sound: null },
  select:           { haptic: "selection", sound: null },
  toggle:           { haptic: "selection", sound: "click" },
  refresh:          { haptic: "light",     sound: "click" },
  longpress:        { haptic: "heavy",     sound: null },
  success:          { haptic: "success",   sound: "chime" },
  error:            { haptic: "error",     sound: "low" },
  warning:          { haptic: "warning",   sound: null },
  paymentDone:      { haptic: "success",   sound: "chime", voice: true },
  punyaWon:         { haptic: "success",   sound: "coins" },
  punyaEarned:      { haptic: "medium",    sound: "bell" },
  reportReady:      { haptic: "success",   sound: "chime" },
  posted:           { haptic: "success",   sound: "click" },
  bookingConfirmed: { haptic: "success",   sound: "bell" },
  // the delight moments (components/feel/moment.tsx and the screens)
  diyaLit:          { haptic: "medium",    sound: "whoosh" },   // a flame catching
  milestone:        { haptic: "success",   sound: "chime" },    // a streak or Punya milestone
  blessing:         { haptic: "success",   sound: "bell" },     // aarti, puja booked, birthday, festival
  storyDone:        { haptic: "success",   sound: "sparkle" },  // a kids story read to the end
  countTick:        { haptic: "light",     sound: null },       // a count-up passing a step
  verdict:          { haptic: "success",   sound: "chime" },    // a match score landing
};

export type FeelOptions = {
  /** false: no sound for this call (the screen already rang its own) */
  sound?: boolean;
  /** false: no haptic for this call */
  haptic?: boolean;
  /** false: no spoken line for this call */
  voice?: boolean;
};

export type FeelSettings = { sound: boolean; vibration: boolean; voice: boolean };

/** Sound on, vibration on, spoken payment confirmation off. */
export const DEFAULT_FEEL_SETTINGS: Readonly<FeelSettings> = { sound: true, vibration: true, voice: false };

export const FEEL_SETTINGS_KEY = "divasya:feel";

/** Read the stored settings; anything missing or broken falls back to the defaults. */
export function parseFeelSettings(raw: string | null | undefined): FeelSettings {
  const out: FeelSettings = { ...DEFAULT_FEEL_SETTINGS };
  if (!raw) return out;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof FeelSettings, unknown>>;
    if (v && typeof v === "object") {
      for (const k of Object.keys(out) as (keyof FeelSettings)[]) if (typeof v[k] === "boolean") out[k] = v[k] as boolean;
    }
  } catch { /* a broken value: the defaults */ }
  return out;
}

/** What one feel() call actually plays, given the settings and the moment. */
export function resolveFeel(
  event: FeelEvent,
  settings: FeelSettings,
  opts: FeelOptions = {},
  pageVisible = true,
): { haptic: HapticKind | null; sound: FeelSound | null; voice: boolean } {
  const p = FEEL_MAP[event];
  const audible = settings.sound && pageVisible;
  return {
    haptic: settings.vibration && opts.haptic !== false ? p.haptic : null,
    sound: audible && opts.sound !== false ? p.sound : null,
    // the spoken line needs both its own switch and sound on
    voice: !!p.voice && audible && settings.voice && opts.voice !== false,
  };
}

// ---- the app-wide light tap --------------------------------------------------

/** What the global pointerdown handler needs to know about the touched element. */
export type TapTarget = {
  tag: string;                 // lower case: "button", "a", "div"…
  role?: string | null;
  type?: string | null;        // input type
  disabled?: boolean;
  noFeel?: boolean;            // inside [data-no-feel]
  feel?: string | null;        // data-feel="select" | "tap" | "none"
  pressed?: boolean;           // has aria-pressed / aria-selected / aria-checked
  editable?: boolean;          // contenteditable
};

const SELECT_ROLES = new Set(["tab", "switch", "radio", "checkbox", "option", "menuitemradio", "menuitemcheckbox"]);
const TEXT_TAGS = new Set(["input", "textarea", "select"]);

/** The haptic a touch on this element gives: a light tap, a selection tick, or none. */
export function tapKindFor(t: TapTarget): "light" | "selection" | null {
  if (t.noFeel || t.disabled || t.editable || t.feel === "none") return null;
  // typing fields keep the keyboard's own feel; a checkbox or radio input ticks
  if (TEXT_TAGS.has(t.tag)) return t.tag === "input" && (t.type === "checkbox" || t.type === "radio") ? "selection" : null;
  if (t.feel === "select") return "selection";
  if (t.feel === "tap") return "light";
  if (t.role && SELECT_ROLES.has(t.role)) return "selection";
  if (t.pressed) return "selection";
  return "light";
}

/** A component's own light haptic right after the global tap would be felt twice. */
export const TAP_WINDOW_MS = 350;
/** Two global taps closer than this play once. */
export const TAP_THROTTLE_MS = 70;

/** True when a haptic of this kind should be dropped because the global tap already gave it.
 *  Outcomes (success, warning, error) and a deliberate heavy thud always play. */
export function suppressedByTap(kind: HapticKind, now: number, lastTapAt: number): boolean {
  if (kind !== "light" && kind !== "medium" && kind !== "selection") return false;
  return now - lastTapAt < TAP_WINDOW_MS;
}

/** The +N count-up: eases out, ends exactly on the amount. */
export function countAt(amount: number, p: number): number {
  const k = Math.min(1, Math.max(0, p));
  return Math.round(amount * (1 - Math.pow(1 - k, 3)));
}
