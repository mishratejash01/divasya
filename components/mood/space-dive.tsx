"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { springValue } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { applyOpen, rectIn, smooth } from "./app-open";
import s from "./space-dive.module.css";

/**
 * Set my mood, in real 3D (design-preview/incoming/zoom-out-v2.html). The button
 * opens into space like an iOS app opening out of its icon. The camera starts on
 * Saturn, glides past Jupiter, Mars and Venus (NASA maps, lit by the Sun, turning
 * on their axes), passes the Moon and descends to the night side of the Earth,
 * settling over the lights of Varanasi: one white point and a ripple.
 *
 * Haptics: medium as the card opens, success as the city appears (the light tap
 * is the button press itself). Tap after the open to skip to the end.
 */
type Props = { from: DOMRect | null; onDone: () => void; onFail: () => void };

const D2R = Math.PI / 180;
const T_OPEN = 0.28;
const T_PIN = T_OPEN + 5.9;
const T_END = T_PIN + 1.5;

// a direction on the Earth (three.js sphere convention: texture u = (lon + 180) / 360)
function dirLonLat(lon: number, lat: number) {
  const phi = (lon + 180) * D2R, la = lat * D2R;
  return new THREE.Vector3(-Math.cos(phi) * Math.cos(la), Math.sin(la), Math.sin(phi) * Math.cos(la));
}
const PLACE = { lon: 83.0, lat: 25.3 }; // Varanasi

// Saturn's rings: C ring, B ring, the Cassini Division, A ring, Encke gap
function ringTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 4;
  const x = c.getContext("2d")!;
  const band = (a: number, b: number, col: string, alpha: number) => { x.fillStyle = `rgba(${col},${alpha})`; x.fillRect(a * 1024, 0, (b - a) * 1024, 4); };
  band(0.0, 0.2, "205,192,168", 0.14);
  band(0.2, 0.3, "226,212,186", 0.42);
  band(0.3, 0.56, "240,228,204", 0.78);
  band(0.62, 0.9, "228,214,188", 0.58);
  x.clearRect(0.8 * 1024, 0, 0.01 * 1024, 4);
  band(0.9, 0.95, "214,200,176", 0.22);
  for (let i = 0; i < 1024; i++) { x.fillStyle = `rgba(255,248,232,${Math.random() * 0.06})`; x.fillRect(i, 0, 1, 4); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const EARTH_VS = `varying vec2 vUv; varying vec3 vN;
  void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const EARTH_FS = `uniform sampler2D day; uniform sampler2D night; uniform sampler2D india; uniform sampler2D indiaDay; uniform vec3 sun;
  varying vec2 vUv; varying vec3 vN;
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  vec3 lightsAt(sampler2D t, vec2 uv){
    vec3 core = lin(texture2D(t, uv).rgb);
    vec3 near = lin(texture2D(t, uv, 2.0).rgb), far = lin(texture2D(t, uv, 3.6).rgb);
    return core + near * 0.55 + far * 0.45;
  }
  void main(){
    float ndl = dot(normalize(vN), sun);
    float lonD = vUv.x * 360.0 - 180.0, latD = vUv.y * 180.0 - 90.0;
    vec2 iu = vec2((lonD - 60.0) / 40.0, latD / 40.0);
    float inside = smoothstep(0.0, 0.05, iu.x) * smoothstep(1.0, 0.95, iu.x) * smoothstep(0.0, 0.05, iu.y) * smoothstep(1.0, 0.95, iu.y);
    vec2 iuc = clamp(iu, 0.0, 1.0);
    vec3 d = lin(texture2D(day, vUv).rgb);
    if (inside > 0.0) d = mix(d, lin(texture2D(indiaDay, iuc).rgb), inside);
    float lit = max(ndl, 0.0);
    vec3 col = d * lit * 1.15;
    col = mix(col, vec3(0.30, 0.46, 0.85) * lit * 0.32, 0.12);
    vec3 lights = lightsAt(night, vUv);
    if (inside > 0.0) lights = mix(lights, lightsAt(india, iuc), inside);
    float dark = 1.0 - smoothstep(-0.14, 0.06, ndl);
    col += lights * vec3(1.0, 0.88, 0.72) * dark * 2.6;
    col += d * dark * vec3(0.05, 0.06, 0.09);
    col += d * vec3(1.0, 0.5, 0.25) * exp(-pow(ndl / 0.05, 2.0)) * 0.10;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const AIR_VS = `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const AIR_FS = `uniform vec3 sun; varying vec3 vN; varying vec3 vW;
  void main(){ vec3 v = normalize(cameraPosition - vW); float rim = pow(clamp(1.0 + dot(v, vN), 0.0, 1.0), 7.0);
    float lit = smoothstep(-0.35, 0.4, dot(vN, sun));
    gl_FragColor = vec4(vec3(0.35, 0.58, 1.0) * rim * lit * 0.55, 1.0); }`;

export function SpaceDive({ from, onDone, onFail }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const cb = useRef({ onDone, onFail });
  useLayoutEffect(() => { cb.current = { onDone, onFail }; });
  const fromRef = useRef(from);

  useEffect(() => {
    const root = rootRef.current!, dim = dimRef.current!, space = spaceRef.current!, pin = pinRef.current!;
    // the canvas is made here, so a remount (StrictMode) never reuses a context this one lost
    const canvas = document.createElement("canvas");
    space.insertBefore(canvas, pin);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      canvas.remove();
      cb.current.onFail();
      return;
    }
    let alive = true, raf = 0, last = 0, clock = 0, ready = false, finished = false;
    let medium = false, success = false, sw = 0, sh = 0;
    const textures: THREE.Texture[] = [];

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 30000);

    const N_CITY = dirLonLat(PLACE.lon, PLACE.lat);
    // the Sun stands over the Atlantic: India is a little past sunset, its lights on
    const SUN = dirLonLat(PLACE.lon - 118, 6).normalize();

    const sunLight = new THREE.DirectionalLight(0xffffff, 3.0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.6;
    scene.add(sunLight, sunLight.target);
    scene.add(new THREE.AmbientLight(0x1a2236, 0.05));

    // stars: thousands of still points, a few bright, never twinkling
    {
      const N = 6000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 12000;
        const sq = Math.sqrt(1 - u * u);
        pos.set([Math.cos(a) * sq * r, u * r, Math.sin(a) * sq * r], i * 3);
        const m = Math.pow(Math.random(), 3.2), warm = Math.random();
        col.set([0.55 + 0.45 * m + warm * 0.05, 0.58 + 0.42 * m, 0.66 + 0.34 * m - warm * 0.08].map((c) => c * (0.25 + 0.75 * m)), i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
    }

    // the planets (not to scale; placed along the camera's path)
    const bodies: { mesh: THREE.Object3D; spin: number }[] = [];
    function planet(map: THREE.Texture, r: number, pos: THREE.Vector3, spin: number, tilt = 0) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }));
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.z = tilt * D2R;
      g.add(mesh);
      scene.add(g);
      bodies.push({ mesh, spin });
      return { group: g, mesh };
    }
    function saturnRings(group: THREE.Group, r: number) {
      const inner = r * 1.24, outer = r * 2.3;
      const geo = new THREE.RingGeometry(inner, outer, 256, 1);
      const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5); }
      // rings scatter sunlight: they glow softly even from the unlit side
      const rt = ringTexture();
      textures.push(rt);
      const mat = new THREE.MeshStandardMaterial({ map: rt, emissiveMap: rt, emissive: 0xffffff, emissiveIntensity: 0.42, transparent: true, side: THREE.DoubleSide, roughness: 1, metalness: 0, depthWrite: false });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.receiveShadow = true;
      ring.castShadow = true;
      group.add(ring);
    }
    function earth(maps: { day: THREE.Texture; night: THREE.Texture; india: THREE.Texture; indiaDay: THREE.Texture; clouds: THREE.Texture }) {
      const R = 10;
      const mat = new THREE.ShaderMaterial({
        uniforms: { day: { value: maps.day }, night: { value: maps.night }, india: { value: maps.india }, indiaDay: { value: maps.indiaDay }, sun: { value: SUN } },
        vertexShader: EARTH_VS,
        fragmentShader: EARTH_FS,
      });
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), mat));
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.005, 160, 120),
        new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: maps.clouds, transparent: true, opacity: 0.88, depthWrite: false, roughness: 1, metalness: 0 }),
      );
      g.add(clouds);
      bodies.push({ mesh: clouds, spin: 0.0025 });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.018, 128, 96), new THREE.ShaderMaterial({
        uniforms: { sun: { value: SUN } }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: AIR_VS, fragmentShader: AIR_FS,
      })));
      scene.add(g);
    }

    // the camera path: one continuous glide
    const S = new THREE.Vector3(-260, 40, -2600), J = new THREE.Vector3(300, -30, -1700), E = new THREE.Vector3(0, 0, 0);
    const MARS = new THREE.Vector3(-90, 22, -700), VENUS = new THREE.Vector3(60, -14, -380), MERC = new THREE.Vector3(-160, 60, -1150), MOON = new THREE.Vector3(16, 14, -90);
    const at = (c: THREE.Vector3, x: number, y: number, z: number, d: number) => c.clone().add(new THREE.Vector3(x, y, z).normalize().multiplyScalar(d));
    const KEYS = [
      { t: 0.0, pos: at(S, 0.55, 0.15, 0.82, 660), look: S },
      { t: 1.25, pos: at(S, 0.72, 0.1, 0.69, 470), look: S },
      { t: 2.15, pos: at(J, -0.35, 0.2, 0.92, 420), look: J },
      { t: 2.95, pos: at(MARS, 0.5, 0.2, 0.85, 72), look: MARS },
      { t: 3.65, pos: at(VENUS, -0.5, 0.2, 0.85, 100), look: VENUS },
      { t: 4.55, pos: N_CITY.clone().multiplyScalar(62).add(new THREE.Vector3(6, 3, 0)), look: E },
      { t: 5.45, pos: N_CITY.clone().multiplyScalar(30), look: E },
      { t: 6.35, pos: N_CITY.clone().multiplyScalar(19.5), look: N_CITY.clone().multiplyScalar(-0.6) },
    ];
    const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k.pos), false, "centripetal");
    const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k.look), false, "centripetal");
    const TT = KEYS.map((k) => k.t), UU = KEYS.map((_, i) => i / (KEYS.length - 1));
    const slopes = TT.map((_, i) => {
      if (i === TT.length - 1) return 0;
      const s1 = (UU[i + 1] - UU[i]) / (TT[i + 1] - TT[i]);
      const s0 = i > 0 ? (UU[i] - UU[i - 1]) / (TT[i] - TT[i - 1]) : s1;
      return (s0 + s1) / 2;
    });
    function paramAt(t: number) {
      if (t <= 0) return 0;
      if (t >= TT[TT.length - 1]) return 1;
      let i = 0;
      while (t > TT[i + 1]) i++;
      const h = TT[i + 1] - TT[i], f = (t - TT[i]) / h, f2 = f * f, f3 = f2 * f;
      return (2 * f3 - 3 * f2 + 1) * UU[i] + (f3 - 2 * f2 + f) * h * slopes[i] + (-2 * f3 + 3 * f2) * UU[i + 1] + (f3 - f2) * h * slopes[i + 1];
    }

    const open = springValue(0, 0.55, 0.92);
    const b = rectIn(root, fromRef.current);
    let saturnGroup: THREE.Group | null = null;
    const tmp = new THREE.Vector3();

    function finish() {
      if (finished || !alive) return;
      finished = true;
      cb.current.onDone();
    }

    function render(t: number, dt: number) {
      const w = root.clientWidth, h = root.clientHeight;
      if (w !== sw || h !== sh) {
        sw = w; sh = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
      }
      // 1 · the button opens into space
      applyOpen(space, dim, open.value, b, w, h);
      // 2 · the camera glides along its path
      const sp = paramAt(Math.max(0, t - T_OPEN));
      camera.position.copy(posCurve.getPoint(sp));
      camera.up.set(0, 1, 0);
      camera.lookAt(lookCurve.getPoint(sp));
      // 3 · the planets turn on their axes
      for (const bd of bodies) bd.mesh.rotation.y += bd.spin * dt * 60;
      // the shadow camera follows Saturn, so its rings and globe shade each other
      if (saturnGroup) {
        sunLight.position.copy(saturnGroup.position).addScaledVector(SUN, 600);
        sunLight.target.position.copy(saturnGroup.position);
      }
      renderer.render(scene, camera);
      // 4 · the city: a single white point and its ripple, as the descent settles
      tmp.copy(N_CITY).multiplyScalar(10.02).project(camera);
      const px = (tmp.x * 0.5 + 0.5) * w, py = (-tmp.y * 0.5 + 0.5) * h;
      pin.style.transform = `translate(${px}px, ${py}px)`;
      const pinA = tmp.z < 1 ? smooth((t - T_PIN) / 0.4) : 0;
      pin.style.opacity = String(pinA);
      pin.classList.toggle(s.on, pinA > 0.05);
    }

    function loop(now: number) {
      raf = 0;
      if (!alive || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (ready) {
        clock += dt;
        open.target = clock >= T_OPEN ? 1 : 0;
        open.step(dt);
        if (!medium && clock >= T_OPEN) { medium = true; haptic("medium"); }
        if (!success && clock >= T_PIN) { success = true; haptic("success"); }
        render(clock, dt);
        if (clock >= T_END) { finish(); return; }
      }
      raf = requestAnimationFrame(loop);
    }

    // nothing runs while the app is in the background; the timeline resumes where it was
    const onVis = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf && alive && !finished) { last = 0; raf = requestAnimationFrame(loop); }
    };
    document.addEventListener("visibilitychange", onVis);

    // a tap once the card is open skips to the city
    const onTap = () => { if (ready && clock > T_OPEN + 0.6) finish(); };
    root.addEventListener("pointerdown", onTap);

    const loader = new THREE.TextureLoader();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tex = (src: string, srgb = true) =>
      new Promise<THREE.Texture>((res, rej) =>
        loader.load(src, (t) => {
          if (!alive) { t.dispose(); return; }
          if (srgb) t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = maxAniso;
          textures.push(t);
          res(t);
        }, undefined, rej),
      );

    Promise.all([
      tex("/earth/earth_day_2048.jpg"), tex("/earth/earth_lights_2048.png"), tex("/earth/india_night.jpg"),
      tex("/earth/earth_clouds_2048.jpg", false), tex("/earth/moon_1024.jpg"), tex("/earth/india_day.jpg"),
      tex("/planets/mercury.webp"), tex("/planets/venus.webp"), tex("/planets/mars.webp"), tex("/planets/jupiter.webp"), tex("/planets/saturn.webp"),
    ]).then(([day, night, india, clouds, moon, indiaDay, mercury, venus, mars, jupiter, saturn]) => {
      if (!alive) return;
      earth({ day, night, india, clouds, indiaDay });
      planet(moon, 2.7, MOON, 0.0015);
      planet(mars, 6.2, MARS, 0.006, 25);
      planet(venus, 9.5, VENUS, 0.0008, 3);
      planet(mercury, 4.2, MERC, 0.002);
      planet(jupiter, 48, J, 0.012, 3);
      const sat = planet(saturn, 40, S, 0.01, 27);
      saturnGroup = sat.group;
      (sat.mesh.material as THREE.MeshStandardMaterial).color.set(0xd6cab2);
      saturnRings(sat.group, 40);
      sat.mesh.castShadow = true;
      sat.mesh.receiveShadow = true;
      const sc = sunLight.shadow.camera;
      sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 300; sc.far = 900;
      sc.updateProjectionMatrix();
      ready = true;
      last = 0;
      if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
    }).catch(() => { if (alive) cb.current.onFail(); });

    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      root.removeEventListener("pointerdown", onTap);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      textures.forEach((t) => t.dispose());
      sunLight.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return (
    <div ref={rootRef} className={s.root} aria-hidden="true">
      <div ref={dimRef} className={s.dim} />
      <div ref={spaceRef} className={s.space}>
        <div ref={pinRef} className={s.pin}><b /><i /></div>
      </div>
    </div>
  );
}
