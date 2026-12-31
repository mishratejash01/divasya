"use client";

// Vastu: five instruments over one computed engine:
//   Compass   flicker-free dial; the card writes straight to the GPU
//   Camera    point the camera, freeze a spot, get the engine's verdict there
//   My home   map rooms once, get a weighted score, work the remedy checklist
//   Main door the 32 door positions of the Vastu Purusha Mandala, tap your door
//   Ask       the vastu guru's chat, grounded in the same computed facts
//
// The compass fires up to 60 events a second. The heading lives in a ref, a
// rAF loop writes one CSS transform, and React text updates at most 4Hz.

import { memo, useCallback, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {
  ArrowCounterClockwise, Bed, Camera, CaretLeft, ChatCircleDots, CheckCircle, Circle, Compass,
  CookingPot, DoorOpen, FlowerLotus, HouseLine, NavigationArrow, PaperPlaneRight, Plus, X,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { useTyping } from "../chat-line";
import { supabaseBrowser } from "@/lib/supabase";
import {
  ZONES16, zone16, padaInfo, roomVerdict, analyzeHome,
  personalDirections, smoothHeading, type HomeRoom, type RoomVerdict,
} from "@/lib/vastu";
import { ROOM_INFO, type RoomType } from "@/lib/vastu/data";
import s from "./vastu.module.css";

// My home, Main door and Ask are a paid tier. The engine, tables and chat
// route beneath them stay live; this flag only gates the UI. To launch the
// tier, set NEXT_PUBLIC_VASTU_PREMIUM=1 in Vercel and redeploy, no code.
const PREMIUM = process.env.NEXT_PUBLIC_VASTU_PREMIUM === "1";

const ROOM_TYPES = Object.keys(ROOM_INFO) as RoomType[];
const ROOM_NAME: Record<RoomType, string> = {
  entrance: "Main entrance", pooja: "Prayer room", kitchen: "Kitchen", master_bedroom: "Master bedroom",
  bedroom: "Bedroom", kids_bedroom: "Children's room", living: "Living room", dining: "Dining",
  study: "Study", toilet: "Toilet", bathroom: "Bathroom", store: "Store room", staircase: "Staircase",
  water_tank: "Overhead tank", borewell: "Borewell", septic_tank: "Septic tank", safe: "Cash locker",
  balcony: "Balcony", garage: "Parking", washing: "Utility",
};
const CAMERA_ROOMS: RoomType[] = ["kitchen", "master_bedroom", "bedroom", "pooja", "toilet", "study", "living", "safe", "entrance", "staircase"];

type Grade = RoomVerdict["grade"];
type Tone = "good" | "plain" | "warn" | "bad";
const TONE: Record<Grade, Tone> = { ideal: "good", good: "good", neutral: "plain", caution: "warn", dosha: "bad", severe: "bad" };
const LABEL: Record<Grade, string> = {
  ideal: "Ideal placement", good: "Well placed", neutral: "Acceptable",
  caution: "Slightly off", dosha: "A Vastu fault", severe: "A serious Vastu fault",
};
const toneClass = (t: Tone) => (t === "good" ? s.good : t === "warn" ? s.warn : t === "bad" ? s.bad : undefined);

/** One language on screen: drop Devanagari asides and Sanskrit names in brackets. */
function en(t: string | null | undefined, keepLines = false): string {
  const out = (t || "")
    .replace(/\s*\((?:[^)]*[ऀ-ॿ][^)]*|[A-Z][a-z]+)\)/g, "")
    .replace(/ — /g, ", ");
  return keepLines ? out.replace(/[ \t]+/g, " ").trim() : out.replace(/\s+/g, " ").trim();
}
const words = (t: string) => t.replace(/\s*\/\s*/g, " and ").replace(/\s*&\s*/g, " and ");

const SWATCH: Record<string, string> = {
  wooden: "#A0703C", cream: "#F3E5C8", "light yellow": "#F6E58D", "light blue": "#ADD8E6", gold: "#D4AF37",
  silver: "#C9CDD2", grey: "#B9B9B9", earthy: "#A47551", terracotta: "#C8643C",
};

/* ---------------- the shared compass core (ref-based, no render storm) ---- */

type CompassCore = {
  live: boolean;
  needsCal: boolean;
  enable: () => Promise<void>;
  headingRef: React.MutableRefObject<number>;
  /** where the card is heading; a drag on the dial writes here too */
  targetRef: React.MutableRefObject<number>;
  /** coarse heading for text — updated at most 4Hz */
  coarse: number;
};

function useCompass(active: boolean): CompassCore {
  const headingRef = useRef(0);
  const targetRef = useRef(0);
  const [live, setLive] = useState(false);
  const [needsCal, setNeedsCal] = useState(false);
  const [coarse, setCoarse] = useState(0);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let lastText = 0;
    const tick = (t: number) => {
      headingRef.current = smoothHeading(headingRef.current, targetRef.current, 0.22);
      if (t - lastText > 250) { lastText = t; setCoarse(headingRef.current); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // Android fires BOTH deviceorientationabsolute (referenced to true north)
    // and deviceorientation (referenced to wherever the phone was when the app
    // opened). Feeding the relative stream into the heading points the compass
    // the wrong way, so once an absolute reading has arrived the plain event is
    // ignored. iOS fires only deviceorientation, but carries webkitCompassHeading
    // (true north) — always trust that when present.
    let gotAbsolute = false;
    const onOrient = (e: DeviceOrientationEvent) => {
      const ev = e as DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
      const isAbsolute = e.type === "deviceorientationabsolute";
      if (isAbsolute) gotAbsolute = true;

      let h: number | null = null;
      if (ev.webkitCompassHeading != null) {
        h = ev.webkitCompassHeading;                       // iOS — true north
      } else if (isAbsolute && e.alpha != null) {
        h = (360 - e.alpha) % 360;                         // Android absolute — true north
      } else if (!gotAbsolute && e.absolute === true && e.alpha != null) {
        h = (360 - e.alpha) % 360;                         // some browsers flag the plain event absolute
      } else {
        // A relative-only reading is not a compass heading — ignore it (it is
        // what made the dial point the wrong way) and ask for calibration.
        if (!gotAbsolute && ev.webkitCompassHeading == null) setNeedsCal(true);
        return;
      }
      targetRef.current = h;
      // iOS reports accuracy in degrees (negative = uncalibrated); otherwise a
      // clean absolute reading clears the hint.
      if (ev.webkitCompassAccuracy != null) setNeedsCal(ev.webkitCompassAccuracy < 0 || ev.webkitCompassAccuracy > 30);
      else setNeedsCal(false);
    };
    window.addEventListener("deviceorientationabsolute", onOrient as EventListener, true);
    window.addEventListener("deviceorientation", onOrient as EventListener, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("deviceorientationabsolute", onOrient as EventListener, true);
      window.removeEventListener("deviceorientation", onOrient as EventListener, true);
    };
  }, [active]);

  const enable = useCallback(async () => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    try {
      if (D && typeof D.requestPermission === "function") {
        const p = await D.requestPermission();
        if (p !== "granted") return;
      }
      setLive(true);
    } catch { setLive(true); }
  }, []);

  return { live, needsCal, enable, headingRef, targetRef, coarse };
}

/** One element that follows the smoothed heading via direct style writes. */
function HeadingRotor({ headingRef, invert, className, style, children }: {
  headingRef: React.MutableRefObject<number>;
  invert?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (el.current)
        el.current.style.transform = `rotate(${invert ? -headingRef.current : headingRef.current}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [headingRef, invert]);
  return <div ref={el} className={className} style={style}>{children}</div>;
}

/* ---------------- the rose: 16 zones, the card turns, the line at the top is where you face ---- */

const RoseSvg = memo(function RoseSvg({ size, active, needle, onPick }: {
  size: number; active: number | null; needle?: boolean; onPick?: (i: number) => void;
}) {
  const c = size / 2, R = c - 6, r2 = R - 46;
  const p = (rr: number, a: number) => `${c + rr * Math.cos(a)},${c + rr * Math.sin(a)}`;
  const ticks: ReactNode[] = [];
  for (let d = 0; d < 360; d += 5) {
    const a = ((d - 90) * Math.PI) / 180, l = d % 45 ? 5 : 10;
    ticks.push(
      <line key={d} x1={c + (r2 - 4) * Math.cos(a)} y1={c + (r2 - 4) * Math.sin(a)}
        x2={c + (r2 - 4 - l) * Math.cos(a)} y2={c + (r2 - 4 - l) * Math.sin(a)} stroke="#F2B98E" strokeWidth={1.2} />,
    );
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`}>
      {ZONES16.map((z, i) => {
        const a0 = ((i * 22.5 - 11.25 - 90) * Math.PI) / 180, a1 = ((i * 22.5 + 11.25 - 90) * Math.PI) / 180;
        const am = ((i * 22.5 - 90) * Math.PI) / 180;
        const lx = c + (R - 23) * Math.cos(am), ly = c + (R - 23) * Math.sin(am);
        const on = i === active;
        return (
          <g key={z.code}>
            <path
              d={`M${p(r2, a0)} L${p(R, a0)} A${R},${R} 0 0 1 ${p(R, a1)} L${p(r2, a1)} A${r2},${r2} 0 0 0 ${p(r2, a0)}Z`}
              className={s.sec}
              fill={on ? "#E8681C" : i % 2 ? "#FFD3B0" : "#FFE2CA"}
              onClick={onPick ? () => onPick(i) : undefined}
            />
            <text x={lx} y={ly} className={cx(s.lbl, z.code.length === 1 && s.lblMain)} fill={on ? "#fff" : "#B4501A"}
              transform={`rotate(${i * 22.5} ${lx} ${ly})`}>{z.code}</text>
          </g>
        );
      })}
      {ticks}
      {needle && (
        <>
          <path d={`M${c},${c - r2 + 20} L${c + 9},${c} L${c},${c + 8} L${c - 9},${c}Z`} fill="#C62828" />
          <path d={`M${c},${c + r2 - 20} L${c + 9},${c} L${c},${c - 8} L${c - 9},${c}Z`} fill="#B4501A" />
          <circle cx={c} cy={c} r={7} fill="#FFFBF6" stroke="#B4501A" strokeWidth={3} />
        </>
      )}
    </svg>
  );
});

/* ---------------- shared bits ---------------- */

function ZoneCard({ zoneIdx, rashi }: { zoneIdx: number; rashi: string | null | undefined }) {
  const z = ZONES16[zoneIdx];
  const me = personalDirections(rashi);
  const mine = me && (z.code === me.code || z.direction === me.dir);
  return (
    <div className={s.zone}>
      <p className={s.dir}>{z.direction}</p>
      <p className={s.life}>{words(z.lifeArea)}</p>
      <table className={s.table}>
        <tbody>
          <tr><td>Element</td><td>{words(z.element)}</td></tr>
          <tr><td>Ruled by</td><td>{words(z.planet)}</td></tr>
          <tr><td>Best for</td><td>{z.idealFor.join(", ")}</td></tr>
          {z.avoidFor.length > 0 && <tr><td>Keep away</td><td>{z.avoidFor.join(", ")}</td></tr>}
          <tr>
            <td>Colours</td>
            <td>
              <span className={s.sw}>{z.colors.map((c) => <i key={c} style={{ background: SWATCH[c] ?? c }} />)}</span>
              {z.colors.join(", ")}
            </td>
          </tr>
        </tbody>
      </table>
      {mine && me && <p className={s.mine}>Your best direction, ruled by {me.lord}, the ruler of your Moon sign</p>}
    </div>
  );
}

function Verdict({ v, children }: { v: RoomVerdict; children?: ReactNode }) {
  return (
    <div className={cx(s.verdict, toneClass(TONE[v.grade]))}>
      <p className={s.grade}><i />{LABEL[v.grade]}</p>
      <p>{en(v.basis)}</p>
      {v.remedy && <p className={s.rem}><b>What to do</b>{en(v.remedy)}</p>}
      {children}
    </div>
  );
}

/* ---------------- Compass tab ---------------- */

function CompassTab({ rashi }: { rashi: string | null | undefined }) {
  const { haptic } = useApp();
  const c = useCompass(true);
  const zoneIdx = zone16(c.coarse);
  const z = ZONES16[zoneIdx];
  const rose = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);

  // Drag to turn the card by hand; the phone's own compass turns it when it reports.
  const angle = (e: React.PointerEvent) => {
    const r = rose.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => { last.current = angle(e); e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    if (last.current === null) return;
    const a = angle(e);
    let d = a - last.current;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    last.current = a;
    const before = zone16(c.targetRef.current);
    c.targetRef.current = (c.targetRef.current - d + 360) % 360;
    c.headingRef.current = c.targetRef.current;
    if (zone16(c.targetRef.current) !== before) haptic(8);
  };
  const onUp = () => { last.current = null; };

  return (
    <div>
      <div ref={rose} className={s.rose} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <i className={s.lubber} />
        <HeadingRotor headingRef={c.headingRef} invert className={s.rotor}>
          <RoseSvg size={300} active={zoneIdx} needle />
        </HeadingRotor>
      </div>
      <p className={s.now}>You are facing <b>{z.direction}</b><span>{Math.round(c.coarse) % 360}°</span></p>
      {c.needsCal && <p className={s.cal}>Move your phone in a figure of eight to steady the compass</p>}
      <ZoneCard zoneIdx={zoneIdx} rashi={rashi} />
      {!c.live && (
        <button className={s.live} onClick={c.enable}>
          <Compass size={20} weight="bold" />Use the phone&apos;s compass
        </button>
      )}
    </div>
  );
}

/* ---------------- Camera tab (freeze a spot, get the verdict) -------------- */

function CameraTab({ onAskGuru }: { onAskGuru?: (seed: string) => void }) {
  const { haptic, user, go } = useApp();
  const c = useCompass(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [frozen, setFrozen] = useState<{ img: string; heading: number } | null>(null);
  const [what, setWhat] = useState<RoomType | null>(null);
  const [saved, setSaved] = useState(false);
  const [camErr, setCamErr] = useState<string | null>(null);

  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  async function startCam() {
    setCamErr(null);
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
      streamRef.current = st;
      if (videoRef.current) { videoRef.current.srcObject = st; await videoRef.current.play(); }
      setCamOn(true);
      if (!c.live) c.enable();
    } catch (e) {
      // say WHY, honestly: a silent button reads as broken
      const name = (e as DOMException)?.name;
      setCamErr(
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow it when asked, or turn on Camera for Divasya in your phone's settings, then try again."
          : name === "NotFoundError"
          ? "No camera was found on this device."
          : "The camera could not start. Close other camera apps and try again.",
      );
    }
  }

  function freeze() {
    const v = videoRef.current;
    if (!v) return;
    const cv = document.createElement("canvas");
    cv.width = v.videoWidth || 720; cv.height = v.videoHeight || 960;
    cv.getContext("2d")?.drawImage(v, 0, 0);
    setFrozen({ img: cv.toDataURL("image/jpeg", 0.8), heading: c.headingRef.current });
    setWhat(null); setSaved(false);
    haptic(14);
  }
  function retake() { setFrozen(null); setWhat(null); setSaved(false); haptic(6); }

  const heading = frozen ? frozen.heading : c.coarse;
  const zoneIdx = zone16(heading);
  const z = ZONES16[zoneIdx];
  const verdict = frozen && what ? roomVerdict(what, zoneIdx) : null;

  async function saveSnapshot() {
    if (!frozen) return;
    // The reading is saved against an account; without one, ask first.
    if (!user) { go("signin"); return; }
    try {
      const sb = supabaseBrowser();
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return;
      await sb.from("vastu_snapshots").insert({
        user_id: auth.user.id, zone: zoneIdx, heading: Math.round(frozen.heading),
        room_type: what, note: verdict ? `${LABEL[verdict.grade]}: ${en(verdict.basis)}` : null,
      });
      setSaved(true); haptic(10);
    } catch { /* stays unsaved; the button remains */ }
  }

  return (
    <div>
      <div className={s.cam}>
        {/* the live camera stays mounted; a frozen frame lays over it, so
            resuming never re-negotiates the stream */}
        <video ref={videoRef} playsInline muted />
        {frozen && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={frozen.img} alt="" />
        )}
        <i className={cx(s.grid3, frozen && s.frozen)} />
        {camOn ? (
          <>
            <div className={s.camtag}><NavigationArrow size={14} weight="fill" />{z.direction}, {Math.round(heading) % 360}°</div>
            {!frozen && <p className={s.camhint}>Point at a spot in your home</p>}
            <button className={s.shut} onClick={frozen ? retake : freeze} aria-label={frozen ? "Retake" : "Freeze this spot"}>
              {frozen ? <ArrowCounterClockwise size={22} weight="bold" /> : <i />}
            </button>
          </>
        ) : (
          <div className={s.camOpen}>
            <button onClick={startCam}><Camera size={20} weight="bold" />Open the camera</button>
          </div>
        )}
      </div>
      {camErr && <p className={s.err}>{camErr}</p>}

      {frozen && (
        <>
          <h3 className={s.h}>What is here?</h3>
          <div className={s.chips}>
            {CAMERA_ROOMS.map((k) => (
              <button key={k} className={cx(k === what && s.on)} onClick={() => { setWhat(k); setSaved(false); haptic(8); }}>
                {ROOM_NAME[k]}
              </button>
            ))}
          </div>
        </>
      )}

      {verdict && (
        <Verdict v={verdict}>
          <div className={s.acts}>
            <button className={cx(saved && s.ok)} onClick={saveSnapshot} disabled={saved}>
              {saved ? <><CheckCircle size={18} weight="fill" />Reading saved</> : "Save this reading"}
            </button>
            {onAskGuru && (
              <button className={s.askBtn} onClick={() => onAskGuru(
                `I froze a spot facing ${z.direction}${what ? ` where my ${ROOM_NAME[what].toLowerCase()} stands` : ""}. The reading says: ${LABEL[verdict.grade]}. ${en(verdict.basis)} What should I understand and do?`,
              )}>
                <ChatCircleDots size={18} weight="bold" />Ask about this
              </button>
            )}
          </div>
        </Verdict>
      )}
    </div>
  );
}

/* ---------------- My home tab (map rooms, score, remedies) --------------- */

type DbRoom = { id: string; room_type: RoomType; zone: number; fixed: boolean };

function HomeTab({ rashi }: { rashi: string | null | undefined }) {
  const { haptic, user, go } = useApp();
  const [propId, setPropId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<DbRoom[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newType, setNewType] = useState<RoomType>("bedroom");
  const [newZone, setNewZone] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const sb = supabaseBrowser();
        const { data: auth } = await sb.auth.getUser();
        if (!auth.user) { setRooms([]); return; }
        let { data: prop } = await sb.from("vastu_properties").select("id").eq("user_id", auth.user.id).limit(1).maybeSingle();
        if (!prop) {
          const ins = await sb.from("vastu_properties").insert({ user_id: auth.user.id }).select("id").single();
          prop = ins.data;
        }
        if (!prop) { setRooms([]); return; }
        setPropId(prop.id);
        const { data } = await sb.from("vastu_rooms").select("id,room_type,zone,fixed").eq("property_id", prop.id).order("created_at");
        setRooms((data ?? []) as DbRoom[]);
      } catch { setRooms([]); }
    })();
  }, []);

  function openAdd() {
    // No account means no property row to hang rooms on; ask before it looks broken.
    if (!user) { go("signin"); return; }
    setNewZone(null);
    setAdding(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setSheetOpen(true)));
  }
  function closeAdd() {
    setSheetOpen(false);
    setTimeout(() => setAdding(false), 300);
  }

  async function addRoom() {
    if (!user) { go("signin"); return; }
    if (!propId || newZone == null) return;
    try {
      const sb = supabaseBrowser();
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return;
      const { data } = await sb.from("vastu_rooms")
        .insert({ user_id: auth.user.id, property_id: propId, room_type: newType, zone: newZone })
        .select("id,room_type,zone,fixed").single();
      if (data) setRooms((r) => [...(r ?? []), data as DbRoom]);
      haptic([10, 30, 10]);
      closeAdd();
    } catch { /* row not added; the sheet stays open */ }
  }

  async function removeRoom(id: string) {
    haptic(8);
    setRooms((r) => (r ?? []).filter((x) => x.id !== id));
    try { await supabaseBrowser().from("vastu_rooms").delete().eq("id", id); } catch { /* refetch next open */ }
  }

  async function toggleFixed(id: string, fixed: boolean) {
    haptic(10);
    setRooms((r) => (r ?? []).map((x) => (x.id === id ? { ...x, fixed } : x)));
    try { await supabaseBrowser().from("vastu_rooms").update({ fixed }).eq("id", id); } catch { /* optimistic */ }
  }

  const analysis = rooms && rooms.length
    ? analyzeHome(rooms.map((r): HomeRoom => ({ room: r.room_type, zone: r.zone })))
    : null;
  const me = personalDirections(rashi);
  const C = 2 * Math.PI * 52;
  const col = analysis ? (analysis.score >= 70 ? "#1E8A4C" : analysis.score >= 50 ? "#B8862F" : "#C62828") : "#1C1C1E";

  return (
    <div>
      {rooms === null && <div className={s.loadingBlock} />}

      {analysis && (
        <>
          <div className={s.score}>
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" className={s.trk} />
              <circle cx="60" cy="60" r="52" className={s.val}
                style={{ stroke: col, strokeDasharray: C, strokeDashoffset: C * (1 - analysis.score / 100) }} />
            </svg>
            <span><b>{analysis.score}</b>out of 100</span>
          </div>
          <p className={s.sline}>
            {analysis.score >= 70 ? "A well-placed home" : analysis.score >= 50 ? "A good home, with a few things to set right" : "Some important things to set right"}
          </p>
          <h3 className={s.h}>Your rooms</h3>
          <div className={s.rooms}>
            {analysis.rooms.map((r, i) => {
              const dbRoom = (rooms ?? [])[i];
              return (
                <div key={dbRoom?.id ?? i} className={cx(s.room, toneClass(TONE[r.verdict.grade]))}>
                  <div className={s.rtop}>
                    <span><b>{ROOM_NAME[r.room]}</b><small>{ZONES16[r.zone].direction}</small></span>
                    <em className={s.tone}><i />{LABEL[r.verdict.grade]}</em>
                    {dbRoom && (
                      <button className={s.x} onClick={() => removeRoom(dbRoom.id)} aria-label="Remove room"><X size={14} weight="bold" /></button>
                    )}
                  </div>
                  {r.verdict.remedy && (
                    <>
                      <p className={s.rem}><b>What to do</b>{en(r.verdict.remedy)}</p>
                      {dbRoom && (
                        <button className={cx(s.done, dbRoom.fixed && s.ok)} onClick={() => toggleFixed(dbRoom.id, !dbRoom.fixed)}>
                          {dbRoom.fixed ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} weight="bold" />}
                          {dbRoom.fixed ? "Done" : "Mark as done"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {rooms && rooms.length === 0 && (
        <p className={s.empty}>Stand at the centre of your home and add each room with its direction. You will see how well each one is placed, and what to set right.</p>
      )}

      {rooms && (
        <button className={s.add} onClick={openAdd}><Plus size={18} weight="bold" />Add a room</button>
      )}

      {analysis && me && (
        <div className={s.personal}>
          <b>Your best direction</b>
          <p>{en(me.desk)}</p>
          <p>{en(me.sleep)}</p>
        </div>
      )}

      {adding && (
        <div className={cx(s.sheet, sheetOpen && s.open)} onClick={(e) => { if (e.target === e.currentTarget) closeAdd(); }}>
          <div className={s.sheetbox}>
            <i className={s.grab} />
            <b className={s.sheeth}>Add a room</b>
            <div className={s.chips}>
              {ROOM_TYPES.map((k) => (
                <button key={k} className={cx(k === newType && s.on)} onClick={() => { setNewType(k); haptic(6); }}>{ROOM_NAME[k]}</button>
              ))}
            </div>
            <p className={s.ask2}>Standing at the centre of your home, which way is the {ROOM_NAME[newType].toLowerCase()}?</p>
            <div className={s.pick}>
              <RoseSvg size={240} active={newZone} onPick={(i) => { setNewZone(i); haptic(8); }} />
            </div>
            <button className={s.cta} onClick={addRoom} disabled={newZone === null}>
              {newZone === null ? "Tap its direction" : `Add ${ROOM_NAME[newType].toLowerCase()}, ${ZONES16[newZone].direction}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Main door tab (the 32 door positions) ---------------------------- */

type Side = "N" | "E" | "S" | "W";
const SIDE_NAME: Record<Side, string> = { N: "North", E: "East", S: "South", W: "West" };
// The border of a 10x10 frame, walked the way the mandala is drawn: N1 beside
// the NW corner toward NE, E1 from NE toward SE, S1 from SE toward SW, W1 from SW toward NW.
const DOOR_CELLS: { side: Side; num: number; col: number; row: number }[] = (["N", "E", "S", "W"] as Side[]).flatMap((side) =>
  Array.from({ length: 8 }, (_, k) => {
    const n = k + 1;
    const [col, row] = side === "N" ? [n, 0] : side === "E" ? [9, n] : side === "S" ? [9 - n, 9] : [0, 9 - n];
    return { side, num: n, col, row };
  }),
);
const QUALITY_CLASS = { auspicious: s.auspicious, neutral: s.neutral, inauspicious: s.inauspicious } as const;

function DoorTab() {
  const { haptic } = useApp();
  const [sel, setSel] = useState<{ side: Side; num: number } | null>(null);
  const info = sel ? padaInfo(sel.side, sel.num) : null;
  const tone: Tone = info ? (info.quality === "auspicious" ? "good" : info.quality === "neutral" ? "plain" : "bad") : "plain";
  return (
    <div>
      <p className={s.lead}>Where does your main door sit along its wall? Tap that spot.</p>
      <div className={s.door}>
        {DOOR_CELLS.map((cell) => (
          <button
            key={`${cell.side}${cell.num}`}
            style={{ gridColumn: cell.col + 1, gridRow: cell.row + 1 }}
            className={cx(QUALITY_CLASS[padaInfo(cell.side, cell.num).quality], sel?.side === cell.side && sel?.num === cell.num && s.sel)}
            data-feel="select"
            onClick={() => setSel({ side: cell.side, num: cell.num })}
            aria-label={`${SIDE_NAME[cell.side]} wall, position ${cell.num}`}
          >
            {cell.num}
          </button>
        ))}
        <div className={s.house}>
          <span className={s.n}>North</span><span className={s.e}>East</span><span className={s.s}>South</span><span className={s.w}>West</span>
          <HouseLine size={54} />
        </div>
      </div>
      <div className={s.key}>
        <span><i className={s.auspicious} />Good</span>
        <span><i className={s.neutral} />Mixed</span>
        <span><i className={s.inauspicious} />Avoid</span>
      </div>
      {info && sel && (
        <div className={cx(s.verdict, toneClass(tone))}>
          <p className={s.grade}><i />{info.quality === "auspicious" ? "A good door" : info.quality === "neutral" ? "A mixed door" : "A door to correct"}</p>
          <p><b>{SIDE_NAME[sel.side]} wall, position {sel.num}.</b> {en(info.effect)}.</p>
          {info.quality !== "auspicious" && (
            <p className={s.rem}>
              <b>What to do</b>
              A door cannot move, but it can be made stronger: keep it brightly lit and spotless, with a clear nameplate, a raised threshold and a fresh toran of mango leaves.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Ask tab: the AI Jyotishi conversation, with the vastu guru ------------- */

type ChatMsg = { role: "user" | "assistant"; content: string };

type Guru = {
  msgs: ChatMsg[];
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  busy: boolean;
  send: (text?: string) => void;
};

function useGuru(context: string): Guru {
  const { profile, uiLang } = useApp();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(text?: string) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    const next: ChatMsg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/vastu/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next, lang: uiLang, context,
          profile: { name: profile?.name, rashi: profile?.rashi },
        }),
      });
      if (!r.body) throw new Error();
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: acc }]);
      }
      if (!acc) throw new Error();
    } catch {
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: "The guru could not be reached just now. Please try again in a moment." }]);
    } finally {
      setBusy(false);
    }
  }

  return { msgs, input, setInput, busy, send: (t?: string) => { void send(t); } };
}

/** Bold (**x**), paragraphs and "- " bullet lines, the shapes the replies use. */
function Rich({ text }: { text: string }) {
  const inline = (t: string, k: string) =>
    t.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? <b key={`${k}-${i}`}>{p.slice(2, -2)}</b> : <span key={`${k}-${i}`}>{p}</span>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`ul-${blocks.length}`}>{list.map((l, i) => <li key={i}>{inline(l, `li-${blocks.length}-${i}`)}</li>)}</ul>);
    list = [];
  };
  text.split("\n").forEach((line) => {
    const m = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (m) { list.push(m[1]); return; }
    flush();
    if (line.trim()) blocks.push(<p key={`p-${blocks.length}`}>{inline(line, `p-${blocks.length}`)}</p>);
  });
  flush();
  return <>{blocks}</>;
}

const SUGGEST: { icon: ReactNode; tint: string; q: string }[] = [
  { icon: <CookingPot size={26} weight="bold" />, tint: s.tBlush, q: "My kitchen faces north-east. What should I do?" },
  { icon: <Bed size={26} weight="bold" />, tint: s.tLilac, q: "Which way should I sleep?" },
  { icon: <DoorOpen size={26} weight="bold" />, tint: s.tGold, q: "Is a south-west main door bad?" },
  { icon: <FlowerLotus size={26} weight="bold" />, tint: s.tMint, q: "Where should the prayer room be?" },
];

function Av({ size }: { size: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={s.av} style={{ width: size, height: size }} src="/vastu-sadhu.webp" alt="" />;
}

function AskTab({ guru }: { guru: Guru }) {
  const { profile, lang } = useApp();
  const kb = useTyping();
  const scroller = useRef<HTMLDivElement>(null);
  const first = profile?.name?.split(" ")[0] || "";
  const started = guru.msgs.length > 0;
  const canSend = !!guru.input.trim() && !guru.busy;
  const show = (t: string) => (lang === "hi" ? t : en(t, true));

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [guru.msgs]);

  return (
    <>
      <div ref={scroller} className={cx(s.thread, !started && s.hello)}>
        {!started ? (
          <>
            <div className={s.helloBox}>
              <Av size={76} />
              <h2>{first ? `Namaste, ${first}` : "Namaste"}</h2>
              <p>Ask me anything about your home. I answer from the same readings as your compass and rooms.</p>
            </div>
            <div className={s.askCards}>
              {SUGGEST.map((x) => (
                <button key={x.q} className={x.tint} onClick={() => guru.send(x.q)}>
                  {x.icon}
                  <span>{x.q}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className={cx(s.msg, s.them)}>
              <Av size={26} />
              <div className={s.bub}>
                <p>{first ? `Namaste ${first}.` : "Namaste."} Tell me about your home, and I will answer from the same readings as your compass and rooms.</p>
              </div>
            </div>
            {guru.msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className={cx(s.msg, s.me)}><div className={s.bub}><p>{m.content}</p></div></div>
              ) : (
                <div key={i} className={cx(s.msg, s.them)}>
                  <Av size={26} />
                  {m.content
                    ? <div className={s.bub}><Rich text={show(m.content)} /></div>
                    : <div className={cx(s.bub, s.typing)} aria-label="Writing"><i /><i /><i /></div>}
                </div>
              ),
            )}
          </>
        )}
      </div>
      <div className={cx(s.composer, kb.typing ? "chat-composer" : "above-tabbar")}>
        <div className={s.field}>
          <input
            value={guru.input}
            onChange={(e) => guru.setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") guru.send(); }}
            onFocus={kb.onFocus}
            onBlur={kb.onBlur}
            placeholder="Ask about your home"
            enterKeyHint="send"
          />
          <button className={cx(!canSend && s.off)} onClick={() => guru.send()} disabled={!canSend}
            aria-label="Send" onPointerDown={(e) => e.preventDefault()}>
            <PaperPlaneRight size={19} weight="fill" />
          </button>
        </div>
      </div>
    </>
  );
}

/* ---------------- the screen ---------------- */

type Tab = "compass" | "camera" | "home" | "door" | "ask";

export function VastuScreen() {
  const { back, profile, haptic } = useApp();
  const [tab, setTab] = useState<Tab>("compass");
  const [homeContext, setHomeContext] = useState("");
  const guru = useGuru(homeContext);

  // Refresh the guru's grounding whenever its tab opens: the saved home map,
  // analysed by the engine right now, becomes the conversation's facts.
  useEffect(() => {
    if (tab !== "ask") return;
    (async () => {
      try {
        const sb = supabaseBrowser();
        const { data: auth } = await sb.auth.getUser();
        if (!auth.user) return;
        const { data } = await sb.from("vastu_rooms").select("room_type,zone").eq("user_id", auth.user.id).limit(30);
        if (!data?.length) { setHomeContext(""); return; }
        const a = analyzeHome(data.map((r) => ({ room: r.room_type as RoomType, zone: r.zone })));
        setHomeContext(
          `Score ${a.score}/100 (${a.grade}). ` +
          a.rooms.map((r) => `${ROOM_INFO[r.room].label} in ${r.zoneName}: ${r.verdict.label}, ${r.verdict.basis}${r.verdict.remedy ? ` Remedy: ${r.verdict.remedy}` : ""}`).join(" | "),
        );
      } catch { /* the guru still answers from zones + personal direction */ }
    })();
  }, [tab]);

  const askGuru = (seed: string) => { guru.setInput(seed); setTab("ask"); };

  const tabs: [Tab, string][] = [
    ["compass", "Compass"],
    ["camera", "Camera"],
    ...(PREMIUM ? ([["home", "My home"], ["door", "Main door"], ["ask", "Ask"]] as [Tab, string][]) : []),
  ];

  return (
    <div className={s.page}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <b>Vastu</b>
        <span className={s.ic} />
      </div>
      <div className={cx(s.tabs, !PREMIUM && s.tabsFew)}>
        {tabs.map(([k, n]) => (
          <button key={k} data-feel="select" className={cx(k === tab && s.on)} onClick={() => setTab(k)}>{n}</button>
        ))}
      </div>
      <div className={cx(s.body, "no-scrollbar", tab === "ask" ? s.chat : "screen-bottom")}>
        {tab === "compass" && <CompassTab rashi={profile?.rashi} />}
        {tab === "camera" && <CameraTab onAskGuru={PREMIUM ? askGuru : undefined} />}
        {PREMIUM && tab === "home" && <HomeTab rashi={profile?.rashi} />}
        {PREMIUM && tab === "door" && <DoorTab />}
        {PREMIUM && tab === "ask" && <AskTab guru={guru} />}
      </div>
    </div>
  );
}
