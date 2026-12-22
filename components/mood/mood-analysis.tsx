"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { play, press, springValue, reduced } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { loadSignals, saveSignals, type SignalId, type Signals } from "./signals";
import s from "./mood-analysis.module.css";

/**
 * Mood Analysis (design-preview/incoming/mood-connect-v2.html). The top of the
 * screen is a sea drawn by one WebGL fragment shader: a low camera over moving
 * water, Fresnel reflection of the sky, and the glitter path of the moon (night)
 * or the sun (day, a light page with a dark button), computed from the same
 * camera so it lies exactly under the disc in the sky. Connect lets the moon set
 * and rise again, connected. The signals are only what Divasya can truly read.
 */
type Props = { onDone: (connected: boolean) => void };

const SEA_VS = `attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const SEA_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform vec2 uMoon;
uniform float uHorizon;
uniform float uTime;
uniform float uSet;
uniform float uDay;
const float F = 1.25;
vec3 ray(vec2 px) { return normalize(vec3((px.x - 0.5 * uRes.x) / uRes.y, (px.y - uHorizon) / uRes.y, F)); }
vec3 sky(float y) { float k = pow(clamp(y * 2.4, 0.0, 1.0), 0.55);
  vec3 night = mix(vec3(0.085, 0.085, 0.095), vec3(0.010, 0.010, 0.012), k);
  vec3 day = mix(vec3(0.80, 0.88, 0.95), vec3(0.33, 0.58, 0.86), k);
  return mix(night, day, uDay); }
void main() {
  vec3 rd = ray(gl_FragCoord.xy);
  vec3 md = ray(vec2(uMoon.x, max(uMoon.y, uHorizon + 1.5)));
  vec3 col = sky(rd.y);
  if (rd.y < 0.0) {
    float t = min(1.0 / -rd.y, 4000.0);
    vec2 p = rd.xz * t;
    float fp = t / (F * uRes.y * max(-rd.y, 0.02));
    vec2 g = vec2(0.0); float a = 0.022, k = 1.1, lost = 0.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      vec2 d = normalize(vec2(sin(fi * 2.4) * 0.85, 1.0));
      float ph = dot(d, p) * k + uTime * sqrt(9.8 * k) * 0.35 + fi * 1.7;
      float f = 1.0 - smoothstep(1.0, 3.0, k * fp);
      float s = a * k;
      g += d * (s * cos(ph) * f);
      lost += s * s * (1.0 - f * f) * 0.5;
      k *= 1.42; a *= 0.7;
    }
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 r = reflect(rd, n); r.y = abs(r.y);
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    vec3 deep = mix(vec3(0.004, 0.004, 0.005), vec3(0.03, 0.15, 0.27), uDay);
    vec3 water = deep * (1.0 - fres) + sky(r.y) * fres;
    float e = mix(1400.0, 700.0, uDay) * (1.0 + 1.3 * uSet);
    vec3 dv = r - md;
    float sx = 1.0 / e + 4.0 * lost * rd.y * rd.y;
    float sy = 1.0 / e + 4.0 * lost;
    float spark = exp(-0.5 * (dv.x * dv.x / sx + (dv.y * dv.y + dv.z * dv.z) / sy)) * sqrt(1.0 / (e * sqrt(sx * sy)));
    float spec = spark * (7.0 + 6.0 * uSet) * fres;
    float haze = 1.0 - exp(-t * 0.018);
    col = mix(water, sky(0.0), haze) + spec * mix(vec3(1.0, 0.9, 0.72), vec3(1.0, 0.98, 0.93) * 1.6, uDay) * (1.0 - 0.7 * haze);
  }
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

const MOON = 70;
const ROWS: { id: SignalId; en: string; hi: string }[] = [
  { id: "checkins", en: "Check-ins", hi: "मन की जाँच" },
  { id: "time", en: "Time of day", hi: "दिन का समय" },
  { id: "panchang", en: "Today's panchang", hi: "आज का पंचांग" },
  { id: "journal", en: "Journal", hi: "जर्नल" },
];

export function MoodAnalysis({ onDone }: Props) {
  const { lang } = useApp();
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const [day] = useState(() => { const h = new Date().getHours(); return h >= 6 && h < 18; });
  const [sig, setSig] = useState<Signals>(() => loadSignals());
  const [phase, setPhase] = useState<"idle" | "busy" | "done">("idle");

  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const moonRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const leadRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const privacyRef = useRef<HTMLParagraphElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const goARef = useRef<HTMLSpanElement>(null);
  const goBRef = useRef<HTMLSpanElement>(null);
  const laterRef = useRef<HTMLButtonElement>(null);
  const sea = useRef<{ sink: (on: boolean) => void; still: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  const cb = useRef(onDone);
  useLayoutEffect(() => { cb.current = onDone; });

  // the sea, the moon, and the entrance
  useEffect(() => {
    const hero = heroRef.current!, skyEl = skyRef.current!, moon = moonRef.current!;
    const still = reduced();
    const cv = document.createElement("canvas");
    hero.insertBefore(cv, skyEl);
    const L = { w: 0, h: 0, hz: 0, mx: 0, my: 0, sink: 1, sx: 1, sy: 1 };
    const sinkS = springValue(0, 0.9, 1); // the moon's drop below its place, px
    let simT = 14, raf = 0, last = 0, alive = true;
    let gl: WebGLRenderingContext | null = null;
    const U: Record<string, WebGLUniformLocation | null> = {};
    let prog: WebGLProgram | null = null, buf: WebGLBuffer | null = null;
    const shaders: WebGLShader[] = [];

    // one full-screen quad, one fragment shader
    try {
      gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    } catch { gl = null; }
    if (gl) {
      const g = gl;
      const sh = (type: number, src: string) => {
        const x = g.createShader(type)!;
        g.shaderSource(x, src); g.compileShader(x); shaders.push(x);
        return g.getShaderParameter(x, g.COMPILE_STATUS) ? x : null;
      };
      const vs = sh(g.VERTEX_SHADER, SEA_VS), fs = sh(g.FRAGMENT_SHADER, SEA_FS);
      prog = g.createProgram();
      if (vs && fs && prog) { g.attachShader(prog, vs); g.attachShader(prog, fs); g.linkProgram(prog); }
      if (!vs || !fs || !prog || !g.getProgramParameter(prog, g.LINK_STATUS)) {
        gl = null; cv.remove();
      } else {
        g.useProgram(prog);
        buf = g.createBuffer();
        g.bindBuffer(g.ARRAY_BUFFER, buf);
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
        const loc = g.getAttribLocation(prog, "aPos");
        g.enableVertexAttribArray(loc);
        g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
        ["uRes", "uMoon", "uHorizon", "uTime", "uSet", "uDay"].forEach((n) => { U[n] = g.getUniformLocation(prog!, n); });
      }
    } else cv.remove();

    // horizon at 56% of the hero, the moon a little right of centre, 27% of the hero above the horizon
    function layout() {
      L.w = hero.clientWidth; L.h = hero.clientHeight;
      L.hz = Math.round(L.h * 0.56);
      L.mx = Math.round(L.w * 0.62);
      L.my = Math.round(L.hz - L.h * 0.27);
      L.sink = L.hz - L.my + MOON * 0.15;
      skyEl.style.height = L.hz + "px";
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.max(1, Math.round(L.w * dpr)); cv.height = Math.max(1, Math.round(L.h * dpr));
      L.sx = cv.width / Math.max(L.w, 1); L.sy = cv.height / Math.max(L.h, 1);
      gl?.viewport(0, 0, cv.width, cv.height);
    }
    // one frame: the moon photo and the shader's moon come from the same numbers
    function draw() {
      const off = sinkS.value, cy = L.my + off;
      moon.style.transform = `translate3d(${L.mx - MOON / 2}px, ${(cy - MOON / 2).toFixed(2)}px, 0)`;
      if (!gl) return;
      gl.uniform2f(U.uRes, cv.width, cv.height);
      gl.uniform2f(U.uMoon, L.mx * L.sx, (L.h - cy) * L.sy);
      gl.uniform1f(U.uHorizon, (L.h - L.hz) * L.sy);
      gl.uniform1f(U.uTime, simT);
      gl.uniform1f(U.uSet, Math.max(0, Math.min(1, off / L.sink)));
      gl.uniform1f(U.uDay, day ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const moving = () => Math.abs(sinkS.v) > 0.01 || Math.abs(sinkS.value - sinkS.target) > 0.05;
    function tick(now: number) {
      raf = 0;
      if (!alive) return;
      const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
      last = now;
      if (!still) simT += dt;
      sinkS.step(dt);
      draw();
      if ((!still || moving()) && !document.hidden) raf = requestAnimationFrame(tick);
    }
    // runs while the sea moves; with reduced motion one frame is drawn; nothing runs while hidden
    function wake() { if (raf || document.hidden || !alive) return; last = performance.now(); raf = requestAnimationFrame(tick); }
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => { layout(); draw(); });
    ro.observe(hero);
    sea.current = { still, sink: (on) => { sinkS.target = on ? L.sink : 0; wake(); } };

    layout(); draw(); wake();

    // entrance: the page fades up from the dive's black, the sea and the moon arrive, then the content in a cascade
    const page = rootRef.current!.firstElementChild as HTMLElement;
    const cascade = [titleRef.current!, leadRef.current!, headRef.current!, listRef.current!, privacyRef.current!, goRef.current!, laterRef.current!];
    if (still) {
      [page, moon, ...cascade].forEach((el) => play(el, [{ opacity: 0 }, { opacity: 1 }], { dur: 300 }));
    } else {
      play(page, [{ opacity: 0 }, { opacity: 1 }], { dur: 500 });
      if (gl) play(cv, [{ opacity: 0 }, { opacity: 1 }], { dur: 700 });
      play(moon, [{ opacity: 0 }, { opacity: 1 }], { at: 150, dur: 900 });
      cascade.forEach((el, i) =>
        play(el, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "translateY(0)" }], { at: 300 + i * 55 + (i >= 5 ? 60 : 0), spring: [0.58, 0.84] }));
    }

    const unpress = [press(goRef.current!), press(laterRef.current!)];
    const tm = timers.current;

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      ro.disconnect();
      unpress.forEach((f) => f());
      tm.forEach((id) => window.clearTimeout(id));
      if (gl) {
        if (buf) gl.deleteBuffer(buf);
        if (prog) gl.deleteProgram(prog);
        shaders.forEach((x) => gl!.deleteShader(x));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      cv.remove();
      sea.current = null;
    };
  }, [day]);

  const after = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  function toggle(id: SignalId) {
    if (phase !== "idle") return;
    if (id !== "checkins" && !sig.checkins) return;
    haptic("selection");
    const next = { ...sig, [id]: !sig[id] };
    setSig(next);
    saveSignals(next);
  }

  // Connect: the moon sets, its path narrowing and brightening, then rises again, connected
  function connect() {
    if (phase !== "idle") return;
    setPhase("busy");
    const next = { ...sig, connected: true };
    setSig(next);
    saveSignals(next);
    const later = laterRef.current!, goA = goARef.current!, goB = goBRef.current!, done = doneRef.current!;
    later.style.pointerEvents = "none";
    if (!sea.current || sea.current.still) {
      play(later, [{ opacity: 1 }, { opacity: 0 }], { then: true, dur: 200 });
      play(goA, [{ opacity: 1 }, { opacity: 0 }], { then: true, dur: 200 });
      play(done, [{ opacity: 0 }, { opacity: 1 }], { at: 200, dur: 260, then: true });
      play(goB, [{ opacity: 0 }, { opacity: 1 }], { at: 200, dur: 260, then: true });
      after(() => haptic("success"), 200);
      after(() => setPhase("done"), 480);
      return;
    }
    // the secondary action steps away first
    play(later, [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(6px)" }], { then: true, dur: 200, ease: "in" });
    play(goA, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.94)" }], { then: true, at: 60, dur: 180, ease: "in" });
    // moonset: a critically damped spring down to the horizon, then back up
    sea.current.sink(true);
    after(() => sea.current?.sink(false), 900);
    play(done, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }], { at: 1480, spring: [0.55, 0.8], then: true });
    after(() => haptic("success"), 1480);
    play(goB, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "scale(1)" }], { at: 1560, spring: [0.5, 0.82], then: true });
    after(() => setPhase("done"), 1700);
  }

  // leaving: the screen fades out, then the mood choice takes over
  function leave(connected: boolean) {
    if (phase === "busy") return;
    setPhase("busy");
    const root = rootRef.current!;
    play(root, [{ opacity: 1 }, { opacity: 0 }], { dur: reduced() ? 200 : 320, ease: "in", then: true });
    after(() => cb.current(connected), reduced() ? 200 : 320);
  }

  return (
    <div ref={rootRef} className={s.root} data-i18n-new>
      <main className={cx(s.page, day && s.day)} style={{ opacity: 0 }}>
        <div ref={heroRef} className={s.hero} aria-hidden="true">
          <div ref={skyRef} className={s.sky}>
            <div ref={moonRef} className={s.moon} style={{ opacity: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {!day && <img src="/earth/moon-disc.webp" alt="" />}
            </div>
          </div>
        </div>

        <section className={s.copy}>
          <h1 ref={titleRef} className={cx(s.title, s.in, lang === "hi" && "font-deva")}>{t("Mood Analysis", "मन का विश्लेषण")}</h1>
          <div ref={leadRef} className={cx(s.lead, s.in)} aria-live="polite">
            <p ref={doneRef} className={s.done} aria-hidden={phase !== "done"}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#34C77B" /><path d="M5.6 10.3l3 3 5.8-6.4" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {t("Connected", "जुड़ गया")}
            </p>
          </div>
        </section>

        <section className={s.signals}>
          <h2 ref={headRef} id="mood-sig-h" className={cx(s.head, s.in)}>{t("Choose signals", "संकेत चुनें")}</h2>
          <div ref={listRef} className={s.in} role="group" aria-labelledby="mood-sig-h">
            {ROWS.map((r) => {
              const dep = r.id !== "checkins" && !sig.checkins;
              return (
                <div key={r.id} className={cx(s.row, dep && s.off)}>
                  <label id={`mood-sig-${r.id}`}>{t(r.en, r.hi)}</label>
                  <button
                    type="button"
                    className={s.switch}
                    role="switch"
                    aria-checked={sig[r.id] && !dep}
                    aria-disabled={dep || undefined}
                    aria-labelledby={`mood-sig-${r.id}`}
                    onClick={() => toggle(r.id)}
                  >
                    <i className={s.fill} />
                    <i className={s.thumb} />
                  </button>
                </div>
              );
            })}
          </div>
          <p ref={privacyRef} className={cx(s.privacy, s.in)}>
            <strong>{t("Your mood data stays on this device.", "आपके मन का डेटा इसी डिवाइस पर रहता है।")}</strong>{" "}
            {t("Divasya is not a medical device. For care, talk to a professional.", "दिव्यस्य कोई चिकित्सा उपकरण नहीं है। देखभाल के लिए किसी विशेषज्ञ से बात करें।")}
          </p>
        </section>

        <div className={s.actions}>
          <button
            ref={goRef}
            type="button"
            className={cx(s.go, s.in)}
            onClick={() => (phase === "idle" ? connect() : phase === "done" ? leave(true) : undefined)}
          >
            <span ref={goARef} aria-hidden={phase === "done"}>{t("Connect", "जोड़ें")}</span>
            <span ref={goBRef} className={s.b} aria-hidden={phase !== "done"}>{t("Done", "हो गया")}</span>
          </button>
          <button ref={laterRef} type="button" className={cx(s.later, s.in)} onClick={() => { if (phase === "idle") leave(false); }}>
            {t("Not now", "अभी नहीं")}
          </button>
        </div>
      </main>
    </div>
  );
}
