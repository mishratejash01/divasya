// ============================================================================
//  The app's feel: one call for the haptic, the sound and (for a payment) the
//  spoken line that go with a moment, and the reward overlays.
//
//    feel("paymentDone")            what each event plays: lib/feel-core FEEL_MAP
//    feel("punyaEarned", { sound: false })   the screen already rang its own bell
//
//    showPaymentSuccess({ amount, title, onDone })  full-screen tick and amount
//    showPunyaWon(amount, { title })                centred card with a burst
//    showPunya(amount)                              a small "+N Punya" that floats up
//
//  The overlays are drawn by components/feel/feel-host.tsx, mounted once in
//  app-shell; each show* call also plays its feel. Everything follows the
//  Sound, Vibration and Spoken payment confirmation switches (Account,
//  Settings) and makes no sound while the app is in the background.
// ============================================================================
import { haptic } from "./haptics";
import { bell } from "./sound";
import { chime, click, coins, low } from "./feel-sounds";
import { feelSettings, pageVisible } from "./feel-settings";
import { resolveFeel, type FeelEvent, type FeelOptions, type FeelSound } from "./feel-core";
import { isAppLang, langInfo, type AppLang } from "./i18n/langs";
import { dictNow, loadDict } from "./i18n/load";
import { translateText } from "./i18n/translate";

export type { FeelEvent, FeelOptions } from "./feel-core";

const SOUNDS: Record<FeelSound, () => void> = {
  chime, coins, click, low,
  bell: () => bell(640, 1.8, 0.2),
};

export function feel(event: FeelEvent, opts: FeelOptions = {}) {
  if (typeof window === "undefined") return;
  const r = resolveFeel(event, feelSettings(), opts, pageVisible());
  if (r.haptic) haptic(r.haptic);
  if (r.sound) { try { SOUNDS[r.sound](); } catch { /* audio is a nicety */ } }
  if (r.voice) speak(PAYMENT_LINE);
}

// ---- the spoken payment confirmation -------------------------------------------

const PAYMENT_LINE = "Payment successful";

function appLang(): AppLang {
  try { const v = localStorage.getItem("divasya-lang"); if (isAppLang(v)) return v; } catch { /* storage off */ }
  return "en";
}

/** Speak a line in the app's language, after the chime has rung. */
async function speak(line: string) {
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!synth) return;
  const lang = appLang();
  let text = line;
  if (lang !== "en") {
    const d = dictNow(lang) ?? (await loadDict(lang));
    text = (d && translateText(d, line)) || line;
  }
  window.setTimeout(() => {
    if (!pageVisible()) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      const tag = langInfo(lang).bcp47;
      u.lang = tag;
      const voice = synth.getVoices().find((v) => v.lang === tag) ?? synth.getVoices().find((v) => v.lang.startsWith(tag.slice(0, 2)));
      if (voice) u.voice = voice;
      u.rate = 1;
      synth.cancel();
      synth.speak(u);
    } catch { /* no voice */ }
  }, 650);
}

// ---- the reward overlays ---------------------------------------------------------

export type FeelOverlay =
  | { id: number; kind: "payment"; amount: number; title?: string; onDone?: () => void }
  | { id: number; kind: "won"; amount: number; title?: string }
  | { id: number; kind: "toast"; amount: number };

type Listener = (o: FeelOverlay) => void;
const listeners = new Set<Listener>();
let seq = 0;

/** components/feel/feel-host.tsx listens here. */
export function onFeelOverlay(f: Listener): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** Payment went through: full-screen tick, the amount counting up, a light burst. */
export function showPaymentSuccess(o: { amount: number; title?: string; onDone?: () => void }) {
  feel("paymentDone");
  const ov: FeelOverlay = { id: ++seq, kind: "payment", ...o };
  if (!listeners.size) { o.onDone?.(); return; }
  listeners.forEach((f) => f(ov));
}

/** A Punya reward won (gift, referral): the centred card. */
export function showPunyaWon(amount: number, o: { title?: string } & FeelOptions = {}) {
  feel("punyaWon", o);
  listeners.forEach((f) => f({ id: ++seq, kind: "won", amount, title: o.title }));
}

/** Punya earned by a practice (mala, mandir, journey day): the small "+N Punya". */
export function showPunya(amount: number, o: FeelOptions = {}) {
  feel("punyaEarned", o);
  listeners.forEach((f) => f({ id: ++seq, kind: "toast", amount }));
}
