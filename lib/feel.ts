// ============================================================================
//  The app's feel: one call for the haptic, the sound and (for a payment) the
//  spoken line that go with a moment, and the reward overlays.
//
//    feel("paymentDone")            what each event plays: lib/feel-core FEEL_MAP
//    feel("punyaEarned", { sound: false })   the screen already rang its own bell
//
//    showPaymentSuccess({ amount, title, onDone })  the green tick and the amount paid
//    showWalletTopUp(amount) / showWalletPayment(amount, { reason })   green +₹ / red −₹
//    showPunyaWon(amount, { reason })               the coin toss and a green "+25"
//    showPunyaSpent(amount, { reason })             the coin flicked away and a red "−25"
//    showPunya(amount, { reason })                  a small black capsule, green "+11"
//    showMalaComplete, showStreakMilestone, showJourneyDay, showJourneyComplete,
//    showAartiComplete, showPunyaMilestone, showPujaBooked, showGitaChapter,
//    showKidsStory, showFestivalToday, showBirthday, showDailyVisit, showKundliReady
//                                                   the other moments below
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
import { chime, click, coinFlick, coinLand, coins, low, sparkle, whoosh } from "./feel-sounds";
import { feelSettings, pageVisible, soundAllowed } from "./feel-settings";
import { flagKey, fmtCount, takeOnce } from "./feel-moments";
import { resolveFeel, type FeelEvent, type FeelOptions, type FeelSound } from "./feel-core";
import { isAppLang, langInfo, type AppLang } from "./i18n/langs";
import { dictNow, loadDict } from "./i18n/load";
import { translateText } from "./i18n/translate";

export type { FeelEvent, FeelOptions } from "./feel-core";

const SOUNDS: Record<FeelSound, () => void> = {
  chime, coins, click, low, whoosh, sparkle, coinFlick, coinLand,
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
//
//  Every moment is drawn the same way (components/feel/moment.tsx): a pure black
//  screen, one real object that does something physical, and the number as the
//  message. A delta is green with "+" when something was added and red with "−"
//  when something was taken away; under it, one short line saying why or who.

/** The one object at the centre of a moment, and what it does. */
export type MomentObject =
  | { kind: "tick" }                                     // a green circle draws itself, then a black tick
  | { kind: "coin"; face: number; motion: "toss" | "away" } // a brass coin tossed up and landing, or flicked away
  | { kind: "diyas"; lit: number }                       // one diya lit per day, the last one bigger
  | { kind: "mala"; src: string }                        // the mala turns into place
  | { kind: "leaf"; month: string; day: number; weekday: string } // a calendar leaf drops in
  | { kind: "art"; src: string };                        // deity art, large, settling in

export type MomentSpec = {
  object: MomentObject;
  /** a white number (an amount paid, beads, days) with an optional word under it */
  count?: { to: number; from?: number; prefix?: string; unit?: string; format?: "inr" | "count"; roll?: boolean };
  /** the coloured delta: green "+25" (up) or red "−25" (down). sign: false for a total. small: a quieter size */
  delta?: { amount: number; dir: "up" | "down"; prefix?: string; sign?: boolean; small?: boolean };
  /** a small line above the title (a Gita chapter) */
  kicker?: string;
  /** the one line: why or who ("Priya joined", "Mala complete") */
  title?: string;
  line?: string;
  /** a verse with its reference */
  verse?: { text: string; ref: string };
  /** the haptic and sound of the final beat (default "success") */
  event?: FeelEvent;
  /** false: the screen already rang its own sound; the moment stays silent */
  sound?: boolean;
  button?: string;
  /** a WhatsApp pill and the system share sheet */
  share?: { text: string; title?: string };
  /** ms; 0 stays until dismissed. Default 5200, or 0 with a share or a verse */
  autoClose?: number;
  onDone?: () => void;
};

/** "+25", "−₹501", "1,000": how a delta is written. */
export function deltaText(d: { amount: number; dir: "up" | "down"; prefix?: string; sign?: boolean }, n = d.amount): string {
  const sign = d.sign === false ? "" : d.dir === "up" ? "+" : "\u2212";
  return `${sign}${d.prefix ?? ""}${fmtCount(n)}`;
}

export type FeelOverlay =
  | { id: number; kind: "moment"; spec: MomentSpec }
  | { id: number; kind: "toast"; amount: number; dir: "up" | "down"; reason?: string }
  | { id: number; kind: "banner"; text: string };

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

type SmallOverlay = Extract<FeelOverlay, { kind: "toast" | "banner" }>;
type NoId<T> = T extends unknown ? Omit<T, "id"> : never;
const emit = (o: NoId<SmallOverlay>) =>
  listeners.forEach((f) => f({ id: ++seq, ...o } as FeelOverlay));

/** A payment went through: the green circle draws, the tick, the amount counts up. */
export function showPaymentSuccess(o: { amount: number; title?: string; onDone?: () => void }) {
  showMoment({
    object: { kind: "tick" },
    count: { to: o.amount, prefix: "₹", roll: true },
    title: "Payment successful", line: o.title,
    event: "paymentDone", autoClose: 4600, onDone: o.onDone,
  });
}

/** Money added to the wallet: the tick, and a green "+₹500". */
export function showWalletTopUp(amount: number, o: { onDone?: () => void } = {}) {
  showMoment({
    object: { kind: "tick" },
    delta: { amount, dir: "up", prefix: "₹" },
    title: "Added to wallet",
    event: "paymentDone", autoClose: 4600, onDone: o.onDone,
  });
}

/** Paid from the wallet: the tick, and a red "−₹501" with what it paid for. */
export function showWalletPayment(amount: number, o: { reason?: string; onDone?: () => void } = {}) {
  showMoment({
    object: { kind: "tick" },
    delta: { amount, dir: "down", prefix: "₹" },
    title: o.reason ?? "Paid from wallet",
    event: "paymentDone", autoClose: 4600, onDone: o.onDone,
  });
}

/** Punya received (a friend joined, a gift): the coin toss and a green "+25".
 *  reason is the one line under the number ("Priya joined", "Today's gift"). */
export function showPunyaWon(amount: number, o: { reason?: string; title?: string } & FeelOptions = {}) {
  showMoment({
    object: { kind: "coin", face: amount, motion: "toss" },
    delta: { amount, dir: "up" },
    title: o.reason ?? o.title ?? "Reward received",
    event: "punyaWon", sound: o.sound,
  });
}

/** Punya spent (a reward redeemed): the coin flicked up and away, a red "−25". */
export function showPunyaSpent(amount: number, o: { reason?: string } & FeelOptions = {}) {
  showMoment({
    object: { kind: "coin", face: amount, motion: "away" },
    delta: { amount, dir: "down" },
    title: o.reason ?? "Reward redeemed",
    event: "warning", sound: o.sound,
  });
}

/** Punya earned by a single practice: a small black capsule at the top with a
 *  green "+11" and the reason ("Prasad offered", "Day 4 done"). */
export function showPunya(amount: number, o: { reason?: string } & FeelOptions = {}) {
  feel("punyaEarned", o);
  emit({ kind: "toast", amount, dir: "up", reason: o.reason });
}

/** Every 108 beads: the mala turns into place, the count rolls to 108, +11. */
export function showMalaComplete(o: { punya: number; src?: string; sound?: boolean }) {
  showMoment({
    object: { kind: "mala", src: o.src ?? "/mala/rudraksha.webp" },
    count: { from: 96, to: 108, unit: "beads", roll: true },
    delta: o.punya ? { amount: o.punya, dir: "up", small: true } : undefined,
    title: "Mala complete",
    event: "blessing", sound: o.sound, autoClose: 4600,
  });
}

const STREAK_LINES: Record<number, string> = {
  3: "You chanted three days running",
  7: "You chanted every day this week",
  21: "Three weeks without missing a day",
  40: "Forty days: a full mandala of practice",
};

/** A chanting streak of 3, 7, 21 or 40 days: one diya lit per day (up to seven). */
export function showStreakMilestone(days: number) {
  showMoment({
    object: { kind: "diyas", lit: Math.max(1, Math.min(7, days)) },
    count: { to: days, unit: days === 1 ? "day in a row" : "days in a row" },
    title: STREAK_LINES[days] ?? "Your chanting keeps its rhythm",
    event: "milestone",
  });
}

/** A journey day completed: its Punya as the small capsule, "Day 4 done".
 *  Called without arguments it does nothing (older call sites). */
export function showJourneyDay(o?: { day: number; punya: number } & FeelOptions) {
  if (!o) return;
  const { day, punya, ...feelOpts } = o;
  showPunya(punya, { ...feelOpts, reason: `Day ${day} done` });
}

/** The last day of a journey: the deity, the words, and a share. */
export function showJourneyComplete(o: { days: number; deity: string; art: string; mantra?: string; share: string }) {
  showMoment({
    object: { kind: "art", src: o.art },
    title: `You completed the ${o.days}-day ${o.deity} journey`, line: o.mantra,
    event: "blessing",
    share: { text: o.share, title: "Divasya" },
  });
}

/** The aarti offered all the way through in My Mandir: the deity, and the words. */
export function showAartiComplete(o: { deity: string; art: string; punya?: number; sound?: boolean }) {
  showMoment({
    object: { kind: "art", src: o.art },
    delta: o.punya ? { amount: o.punya, dir: "up" } : undefined,
    title: o.punya ? "Aarti offered" : "Aarti complete",
    line: o.punya ? undefined : `Offered to ${o.deity}`,
    event: "blessing", sound: o.sound,
  });
}

/** The app-wide Punya crossed 100, 500, 1,000 or 5,000: the coin toss and the total. */
export function showPunyaMilestone(m: number) {
  showMoment({
    object: { kind: "coin", face: m, motion: "toss" },
    delta: { amount: m, dir: "up", sign: false },
    title: "Total Punya",
    event: "milestone",
  });
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "2027-01-14" as a calendar leaf: January, 14, Thursday. Null when it cannot be read. */
export function leafDate(iso: string | null | undefined): { month: string; day: number; weekday: string } | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { month: MONTHS[mo - 1], day: d, weekday: WEEKDAYS[wd] };
}

/** After the payment screen: a calendar leaf with the date the puja is booked for. */
export function showPujaBooked(o: { name: string; date?: string | null; chadhava?: boolean }) {
  const leaf = leafDate(o.date ?? null);
  const what = o.chadhava ? "Chadhava" : "puja";
  showMoment({
    object: leaf ? { kind: "leaf", ...leaf } : { kind: "art", src: "/spot/puja-booked.webp" },
    title: `Your ${what} is booked`,
    line: o.name,
    event: "blessing",
  });
}

/** The last verse of a Gita chapter read: the chapter's key verse. */
export function showGitaChapter(o: { chapter: number; name: string; verse: string; ref: string }) {
  showMoment({
    object: { kind: "art", src: "/gita-krishna-arjun.webp" },
    kicker: `Chapter ${o.chapter} complete`, title: o.name,
    verse: { text: o.verse, ref: o.ref },
    event: "milestone", autoClose: 0,
  });
}

/** A kids story read to the end. */
export function showKidsStory(o: { title: string; art: string }) {
  showMoment({
    object: { kind: "art", src: o.art },
    title: "Story finished", line: o.title,
    event: "storyDone",
  });
}

/** Today is a festival in the catalog: "Shubh <Festival>". */
export function showFestivalToday(o: { name: string; art: string }) {
  showMoment({
    object: { kind: "art", src: o.art },
    title: `Shubh ${o.name}`,
    line: "May the day fill your home with light and joy.",
    event: "blessing",
  });
}

/** The profile's birthday: a blessing with the chosen deity. */
export function showBirthday(o: { name: string; deity: string; art: string }) {
  showMoment({
    object: { kind: "art", src: o.art },
    title: o.name ? `Happy birthday, ${o.name}` : "Happy birthday",
    line: `May ${o.deity} bless the year ahead with health, peace and joy.`,
    event: "blessing", autoClose: 0,
  });
}

/** The first open of a day (from the second day in a row): a small capsule at the top. */
export function showDailyVisit(n: number) {
  feel("select");
  emit({ kind: "banner", text: `Day ${n} with Divasya` });
}

/** A Kundli made for the first time: a small capsule at the top and the done chime. */
export function showKundliReady() {
  feel("reportReady");
  emit({ kind: "banner", text: "Your Kundli is ready" });
}
