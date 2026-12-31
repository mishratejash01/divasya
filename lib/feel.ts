// ============================================================================
//  The app's feel: one call for the haptic, the sound and (for a payment) the
//  spoken line that go with a moment, and the reward overlays.
//
//    feel("paymentDone")            what each event plays: lib/feel-core FEEL_MAP
//    feel("punyaEarned", { sound: false })   the screen already rang its own bell
//
//    showPaymentSuccess({ amount, title, onDone })  full-screen tick and amount
//    showPunyaWon(amount, { title })                full-screen coins and lotus
//    showPunya(amount)                              a small "+N Punya" that floats up
//    showMalaComplete, showStreakMilestone, showJourneyDay, showJourneyComplete,
//    showAartiComplete, showPunyaMilestone, showPujaBooked, showGitaChapter,
//    showKidsStory, showFestivalToday, showBirthday, showDailyVisit
//                                                   the delight moments below
//
//  The overlays are drawn by components/feel/feel-host.tsx, mounted once in
//  app-shell. The full-screen moments (components/feel/moment.tsx) play their
//  haptics and sound on their own beats; a toast plays its feel at once.
//  "Shown once" flags (once()) keep a moment to its one occurrence. Everything follows the
//  Sound, Vibration and Spoken payment confirmation switches (Account,
//  Settings) and makes no sound while the app is in the background.
// ============================================================================
import { haptic } from "./haptics";
import { bell } from "./sound";
import { chime, click, coins, low, sparkle, whoosh } from "./feel-sounds";
import { feelSettings, pageVisible, soundAllowed } from "./feel-settings";
import { dayMonth, flagKey, fmtCount, takeOnce } from "./feel-moments";
import { resolveFeel, type FeelEvent, type FeelOptions, type FeelSound } from "./feel-core";
import { isAppLang, langInfo, type AppLang } from "./i18n/langs";
import { dictNow, loadDict } from "./i18n/load";
import { translateText } from "./i18n/translate";

export type { FeelEvent, FeelOptions } from "./feel-core";

const SOUNDS: Record<FeelSound, () => void> = {
  chime, coins, click, low, whoosh, sparkle,
  bell: () => bell(640, 1.8, 0.2),
};

export function feel(event: FeelEvent, opts: FeelOptions = {}) {
  if (typeof window === "undefined") return;
  const r = resolveFeel(event, feelSettings(), opts, pageVisible());
  if (r.haptic) haptic(r.haptic);
  if (r.sound) { try { SOUNDS[r.sound](); } catch { /* audio is a nicety */ } }
  if (r.voice) speak(PAYMENT_LINE);
}

/** Just a sound, if the Sound switch allows it. */
export function playSound(name: FeelSound) {
  if (typeof window === "undefined" || !soundAllowed()) return;
  try { SOUNDS[name](); } catch { /* audio is a nicety */ }
}

/** True the first time this occurrence is seen on this device (and marks it).
 *  once("birthday", userId, 2027) */
export function once(kind: string, ...parts: (string | number | null | undefined)[]): boolean {
  if (typeof window === "undefined") return false;
  let store: Storage | null = null;
  try { store = window.localStorage; } catch { /* storage off */ }
  return takeOnce(store, flagKey(kind, ...parts));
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

// ---- the overlays ------------------------------------------------------------------

/** The deep ground of a full-screen moment, chosen for what it celebrates. */
export type MomentTheme =
  | "plum"     // Punya, milestones
  | "kumkum"   // puja, aarti, mandir
  | "night"    // streaks, the diya
  | "dawn"     // festivals, birthdays (light ground, black text)
  | "green"    // a payment
  | "peacock"  // the Gita
  | "indigo";  // kids stories

/** The art at the centre of a moment, and how it enters. */
export type MomentHero =
  | { kind: "art"; src: string }            // painted art: springs in and settles
  | { kind: "diya" }                        // the bowl rises, then the flame catches
  | { kind: "mala"; src: string }           // the last beads of the ring light round to the top
  | { kind: "lotus" }                       // a lotus opens petal by petal
  | { kind: "tick" }                        // a white disc and a tick drawing itself
  | { kind: "leaf"; day: string; month: string }; // a calendar leaf and a swaying temple bell

/** What falls across the whole screen. */
export type MomentParticle = "petals" | "marigold" | "rose" | "flowers" | "coins" | "akshat" | "stars" | "starburst";

export type MomentSpec = {
  theme: MomentTheme;
  hero: MomentHero;
  /** center: art over a big number. editorial: the art bleeds off the right edge, words set left. */
  layout?: "center" | "editorial";
  /** a small line above the headline */
  kicker?: string;
  /** the big number that counts up, with a word under it ("Punya", "days") */
  count?: { to: number; prefix?: string; unit?: string; format?: "inr" | "count" };
  headline: string;
  line?: string;
  /** a verse set in the serif, with its reference */
  verse?: { text: string; ref: string };
  particles?: MomentParticle[];
  /** the haptic and sound of the last beat (default "success") */
  event?: FeelEvent;
  /** false: the screen already rang its own sound */
  sound?: boolean;
  button?: string;
  /** a WhatsApp pill and the system share sheet */
  share?: { text: string; title?: string };
  /** ms; 0 stays until dismissed. Default 5200, or 0 with a share */
  autoClose?: number;
  onDone?: () => void;
};

export type FeelOverlay =
  | { id: number; kind: "moment"; spec: MomentSpec }
  | { id: number; kind: "toast"; amount: number }
  | { id: number; kind: "banner"; text: string }
  | { id: number; kind: "fall"; particles: MomentParticle[] };

type Listener = (o: FeelOverlay) => void;
const listeners = new Set<Listener>();
let seq = 0;

/** components/feel/feel-host.tsx listens here. */
export function onFeelOverlay(f: Listener): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** Any full-screen moment. Moments queue and play one at a time. */
export function showMoment(spec: MomentSpec) {
  if (!listeners.size) { spec.onDone?.(); return; }
  const ov: FeelOverlay = { id: ++seq, kind: "moment", spec };
  listeners.forEach((f) => f(ov));
}

type SmallOverlay = Extract<FeelOverlay, { kind: "toast" | "banner" | "fall" }>;
type NoId<T> = T extends unknown ? Omit<T, "id"> : never;
const emit = (o: NoId<SmallOverlay>) =>
  listeners.forEach((f) => f({ id: ++seq, ...o } as FeelOverlay));

/** Payment went through: deep green, the tick draws itself, the amount counts up. */
export function showPaymentSuccess(o: { amount: number; title?: string; onDone?: () => void }) {
  showMoment({
    theme: "green", hero: { kind: "tick" },
    count: { to: o.amount, format: "inr" },
    headline: "Payment successful", line: o.title,
    particles: ["petals"], event: "paymentDone", button: "Continue", autoClose: 4600, onDone: o.onDone,
  });
}

/** A Punya reward won (gift, referral): coins and a lotus over deep plum. */
export function showPunyaWon(amount: number, o: { title?: string } & FeelOptions = {}) {
  showMoment({
    theme: "plum", hero: { kind: "art", src: "/spot/punya.webp" },
    count: { to: amount, prefix: "+", unit: "Punya" },
    headline: o.title ?? "You won Punya", line: o.title ? `You won ${fmtCount(amount)} Punya` : undefined,
    particles: ["coins", "petals"], event: "punyaWon", sound: o.sound, button: "Continue",
  });
}

/** Punya earned by a single practice (prasad, a journey day): the small "+N Punya". */
export function showPunya(amount: number, o: FeelOptions = {}) {
  feel("punyaEarned", o);
  emit({ kind: "toast", amount });
}

/** Every 108 beads: the ring completes, the bell, +N Punya counting. */
export function showMalaComplete(o: { punya: number; src?: string; sound?: boolean }) {
  showMoment({
    theme: "plum", hero: { kind: "mala", src: o.src ?? "/spot/mala-done.webp" },
    count: { to: o.punya, prefix: "+", unit: "Punya" },
    headline: "Mala complete", line: "108 beads, counted with care",
    particles: ["petals"], event: "blessing", sound: o.sound, button: "Continue", autoClose: 4200,
  });
}

const STREAK_LINES: Record<number, string> = {
  3: "Three days of chanting in a row.",
  7: "A full week of chanting, every day.",
  21: "Three weeks without missing a day.",
  40: "Forty days: a full mandala of practice.",
};

/** A chanting streak of 3, 7, 21 or 40 days: a diya lighting under the night sky. */
export function showStreakMilestone(days: number) {
  showMoment({
    theme: "night", hero: { kind: "diya" },
    count: { to: days, unit: days === 1 ? "day" : "days" },
    headline: `${days}-day streak`, line: STREAK_LINES[days] ?? "Your chanting keeps its rhythm.",
    particles: ["stars"], event: "milestone", button: "Continue",
  });
}

/** A journey day completed: petals drift gently down over the screen. */
export function showJourneyDay() {
  emit({ kind: "fall", particles: ["petals", "marigold"] });
}

/** The last day of a journey: the deity, the words, and a share. */
export function showJourneyComplete(o: { days: number; deity: string; art: string; mantra?: string; share: string }) {
  showMoment({
    theme: "kumkum", layout: "editorial", hero: { kind: "art", src: o.art },
    kicker: "Journey complete",
    headline: `You completed the ${o.days}-day ${o.deity} journey`, line: o.mantra,
    particles: ["marigold", "flowers", "petals"], event: "blessing", button: "Continue",
    share: { text: o.share, title: "Divasya" },
  });
}

/** The darshan done in My Mandir (diya lit and aarti offered): bell and a flower shower. */
export function showAartiComplete(o: { deity: string; art: string; punya?: number; sound?: boolean }) {
  showMoment({
    theme: "kumkum", layout: "editorial", hero: { kind: "art", src: o.art },
    kicker: `Offered to ${o.deity}`,
    count: o.punya ? { to: o.punya, prefix: "+", unit: "Punya" } : undefined,
    headline: "Aarti complete",
    particles: ["flowers", "marigold", "rose"], event: "blessing", sound: o.sound, button: "Continue",
  });
}

/** The app-wide Punya crossed 100, 500, 1,000 or 5,000: a lotus opens. */
export function showPunyaMilestone(m: number) {
  showMoment({
    theme: "plum", hero: { kind: "lotus" },
    count: { to: m, unit: "Punya" },
    headline: "A Punya milestone",
    line: "Every mala, aarti and day of practice added to this.",
    particles: ["petals", "coins"], event: "milestone", button: "Continue",
  });
}

/** After the payment screen: the date the puja is booked for, and the temple bell. */
export function showPujaBooked(o: { name: string; date?: string | null; chadhava?: boolean }) {
  const when = dayMonth(o.date ?? null);
  const what = o.chadhava ? "Chadhava" : "puja";
  const [day, ...rest] = (when ?? "").split(" ");
  showMoment({
    theme: "kumkum",
    hero: when ? { kind: "leaf", day, month: rest.join(" ") } : { kind: "art", src: "/spot/puja-booked.webp" },
    headline: when ? `Your ${what} is booked for ${when}` : `Your ${what} is booked`,
    line: o.name,
    particles: ["marigold", "akshat"], event: "blessing", button: "Continue",
  });
}

/** The last verse of a Gita chapter read: the chapter's key verse. */
export function showGitaChapter(o: { chapter: number; name: string; verse: string; ref: string }) {
  showMoment({
    theme: "peacock", layout: "editorial", hero: { kind: "art", src: "/gita-krishna-arjun.webp" },
    kicker: `Chapter ${o.chapter} complete`, headline: o.name,
    verse: { text: o.verse, ref: o.ref },
    particles: ["petals"], event: "milestone", button: "Continue", autoClose: 0,
  });
}

/** A kids story read to the end: stars burst and a cheerful chime. */
export function showKidsStory(o: { title: string; art: string }) {
  showMoment({
    theme: "indigo", hero: { kind: "art", src: o.art },
    kicker: "Story finished", headline: "Well done!", line: o.title,
    particles: ["starburst", "stars"], event: "storyDone", button: "Continue",
  });
}

/** Today is a festival in the catalog: "Shubh <Festival>" and falling marigold. */
export function showFestivalToday(o: { name: string; art: string }) {
  showMoment({
    theme: "dawn", layout: "editorial", hero: { kind: "art", src: o.art },
    kicker: "Today", headline: `Shubh ${o.name}`,
    line: "May the day fill your home with light and joy.",
    particles: ["marigold", "flowers", "petals"], event: "blessing", button: "Continue",
  });
}

/** The profile's birthday: a blessing with the chosen deity. */
export function showBirthday(o: { name: string; deity: string; art: string }) {
  showMoment({
    theme: "dawn", layout: "editorial", hero: { kind: "art", src: o.art },
    kicker: "A blessing for you",
    headline: o.name ? `Happy birthday, ${o.name}` : "Happy birthday",
    line: `May ${o.deity} bless the year ahead with health, peace and joy.`,
    particles: ["petals", "marigold"], event: "blessing", button: "Thank you", autoClose: 0,
  });
}

/** The first open of a day (from the second day in a row): a small banner. */
export function showDailyVisit(n: number) {
  feel("select");
  emit({ kind: "banner", text: `Day ${n} with Divasya` });
}
