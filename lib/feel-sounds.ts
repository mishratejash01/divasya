// ============================================================================
//  The feel layer's sounds, all original and synthesized at runtime with the
//  Web Audio API: no recorded files, nothing taken from another app.
//
//    chime  a bright two-note rise (A5 then E6), for a done moment
//    coins  a short cascade of small metallic pings, each pitch a little random
//    click  a soft tick of filtered noise
//    low    a low, soft falling tone for something that did not work
//    whoosh a soft breath of air rising into a flame (a diya catching)
//    sparkle a light, cheerful rising arpeggio (a kids story finished)
//
//  The temple bell (lib/sound.ts) is the fifth sound, used for Punya.
//  Callers check the Sound switch first (lib/feel.ts); these only play.
// ============================================================================
import { audioContext } from "./sound";

type Ctx = AudioContext;

/** One plucked tone: a fast attack and an exponential fall. */
function tone(c: Ctx, out: AudioNode, at: number, freq: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(out);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function master(c: Ctx, level: number): GainNode {
  const m = c.createGain();
  m.gain.value = level;
  m.connect(c.destination);
  return m;
}

export function chime() {
  const c = audioContext();
  if (!c) return;
  const m = master(c, 0.5);
  const t = c.currentTime + 0.01;
  // each note: a sine body with a quiet octave above it for brightness
  [[880, 0], [1318.5, 0.11]].forEach(([f, d]) => {
    tone(c, m, t + d, f, 0.62, 0.16);
    tone(c, m, t + d, f * 2, 0.3, 0.035, "triangle");
  });
}

export function coins() {
  const c = audioContext();
  if (!c) return;
  const m = master(c, 0.45);
  const n = 7;
  let at = c.currentTime + 0.01;
  for (let i = 0; i < n; i++) {
    const f = 2300 + Math.random() * 1100;
    const g = 0.09 * (1 - i / (n + 2));
    // a struck small coin: the fundamental and an inharmonic partial above it
    tone(c, m, at, f, 0.16 + Math.random() * 0.06, g);
    tone(c, m, at, f * 2.76, 0.07, g * 0.35);
    at += 0.045 + Math.random() * 0.03;
  }
}

let noise: AudioBuffer | null = null;
export function click() {
  const c = audioContext();
  if (!c) return;
  if (!noise) {
    noise = c.createBuffer(1, Math.round(c.sampleRate * 0.03), c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2600;
  bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.value = 0.22;
  src.connect(bp);
  bp.connect(g);
  g.connect(c.destination);
  src.start();
}

export function low() {
  const c = audioContext();
  if (!c) return;
  const m = master(c, 0.5);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.connect(m);
  const t = c.currentTime + 0.01;
  tone(c, lp, t, 233, 0.26, 0.2, "triangle");
  tone(c, lp, t + 0.16, 185, 0.38, 0.2, "triangle");
}

/** A diya catching: a short breath of filtered noise whose band rises, then a
 *  low warm body as the flame settles. */
export function whoosh() {
  const c = audioContext();
  if (!c) return;
  const len = 0.62;
  const buf = c.createBuffer(1, Math.round(c.sampleRate * len), c.sampleRate);
  const d = buf.getChannelData(0);
  // pink-ish noise: a running average softens the hiss
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = last * 0.86 + (Math.random() * 2 - 1) * 0.14; d[i] = last * 3.2; }
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(320, t);
  bp.frequency.exponentialRampToValueAtTime(1900, t + 0.22);
  bp.frequency.exponentialRampToValueAtTime(700, t + len);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.09);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(bp); bp.connect(g); g.connect(c.destination);
  src.start(t);
  src.stop(t + len + 0.02);
  // the flame's warm body
  const m = master(c, 0.35);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 500; lp.connect(m);
  tone(c, lp, t + 0.12, 110, 0.5, 0.12, "triangle");
}

/** A kids story finished: four quick bright notes rising (C6 E6 G6 C7). */
export function sparkle() {
  const c = audioContext();
  if (!c) return;
  const m = master(c, 0.42);
  const t = c.currentTime + 0.01;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    tone(c, m, t + i * 0.075, f, 0.42, 0.12);
    tone(c, m, t + i * 0.075, f * 2, 0.16, 0.025, "triangle");
  });
}
