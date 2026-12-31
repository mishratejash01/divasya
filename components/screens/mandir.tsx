"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CaretDown, CaretLeft, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { isIosApp } from "@/lib/platform";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { DEITIES } from "@/lib/demo";
import { useCatalog, getDeities } from "@/lib/catalog";
import { bell, conch, ting, preloadTempleSounds } from "@/lib/sound";
import { feel, showAartiComplete, showPunya } from "@/lib/feel";
import { DEITY_NAMES } from "@/lib/feel-moments";
import { Iconify } from "../iconify";
import { prasadFor, type PrasadItem } from "@/lib/prasad";
import s from "./mandir.module.css";

type God = { id: string; name: string; deva: string; color: string; tagline: string; aarti: string };

// Which flowers each deity likes: public/mandir/flowers/<slug>.webp
const FLOWERS_BY_DEITY: Record<string, string[]> = {
  krishna: ["tulsi", "lotus", "marigold"],
  shiva: ["belpatra", "kaner", "jasmine"],
  hanuman: ["marigold", "rose"],
  durga: ["hibiscus", "rose", "marigold"],
  ganesha: ["hibiscus", "marigold"],
  lakshmi: ["lotus", "marigold", "rose"],
  vishnu: ["tulsi", "lotus", "marigold"],
  ram: ["marigold", "rose", "tulsi"],
  saraswati: ["jasmine", "lotus"],
  surya: ["marigold", "hibiscus"],
  shani: ["kaner", "marigold"],
  kartikeya: ["marigold", "jasmine", "rose"],
  radhakrishna: ["lotus", "rose", "tulsi"],
};
const DEFAULT_FLOWERS = ["marigold", "rose", "jasmine"];

// Deities beyond the catalog's first five: each has its own portrait
// (/spot/deity-<id>.webp) and aarti (/aarti/<id>.mp3).
const EXTRA_GODS: God[] = [
  { id: "lakshmi", name: "Maa Lakshmi", deva: "माँ लक्ष्मी", color: "#C0392B", tagline: "Giver of prosperity", aarti: "Om Jai Lakshmi Mata" },
  { id: "vishnu", name: "Shri Vishnu", deva: "श्री विष्णु", color: "#2E5B9A", tagline: "Preserver of the universe", aarti: "Om Jai Jagdish Hare" },
  { id: "ram", name: "Shri Ram", deva: "श्री राम", color: "#3F7F86", tagline: "Maryada Purushottam", aarti: "Shri Ramchandra Kripalu" },
  { id: "saraswati", name: "Maa Saraswati", deva: "माँ सरस्वती", color: "#7A8CA8", tagline: "Goddess of wisdom", aarti: "Jai Saraswati Mata" },
  { id: "surya", name: "Surya Dev", deva: "सूर्य देव", color: "#D9822B", tagline: "The radiant Sun", aarti: "Om Jai Surya Bhagwan" },
  { id: "shani", name: "Shani Dev", deva: "शनि देव", color: "#2B3F73", tagline: "Lord of karma and justice", aarti: "Jai Jai Shani Dev" },
  { id: "kartikeya", name: "Kartikeya", deva: "कार्तिकेय", color: "#C9772B", tagline: "The divine commander", aarti: "Shri Kartikey Aarati" },
  { id: "radhakrishna", name: "Radha-Krishna", deva: "राधा-कृष्ण", color: "#D46A9A", tagline: "Divine love", aarti: "Aarti Yugal Kishore Ki" },
];

const FLOOR_CAP = 70;

type Falling = { id: number; x: number; slug: string; rot: number; spin: number; land: number; dur: number; delay: number };
type Landed = { id: number; x: number; slug: string; spin: number; land: number; scale: number };

// lit agarbatti tips on the thali artwork, as % of the thali picture
const TIPS: [number, number][] = [[81.7, 1.2], [92.4, 5.4], [85.7, 15.7]];

let petalSeq = 0;

// "Aarti complete": the recording played through once, or, where no recording
// plays (iPhone, a missing file, audio blocked), this long into the aarti.
const AARTI_FALLBACK_MS = 90_000;

export function MandirScreen() {
  const { back, deityId: profileDeityId, setDeity, addPunya, haptic, lang } = useApp();
  const hi = lang === "hi";
  const t = (en: string, h: string) => (hi ? h : en);
  const ios = isIosApp();

  // own selection so switching works even with no profile; synced to the profile when there is one
  const [pickedId, setPickedId] = useState<string | null>(null);
  const deityId = pickedId ?? profileDeityId;
  const catalogGods = useCatalog(getDeities, DEITIES) as unknown as God[];
  const gods = [...catalogGods, ...EXTRA_GODS.filter((g) => !catalogGods.some((c) => c.id === g.id))];
  const deity = gods.find((g) => g.id === deityId) ?? gods[0];
  const flowerSet = FLOWERS_BY_DEITY[deity.id] ?? DEFAULT_FLOWERS;

  const [lit, setLit] = useState(false);
  const [aarti, setAarti] = useState(false);
  const [blessed, setBlessed] = useState(false);
  const [sound, setSound] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [falling, setFalling] = useState<Falling[]>([]);
  const [floor, setFloor] = useState<Landed[]>([]);
  const [audioMsg, setAudioMsg] = useState<"" | "missing" | "blocked">("");
  // Prasad: one of the deity's bhog items, chosen from a sheet and set down on
  // the platform before the deity on a brass thali.
  const [prasadOpen, setPrasadOpen] = useState(false);
  const [offered, setOffered] = useState<{ item: PrasadItem; key: number } | null>(null);
  const [prasadNote, setPrasadNote] = useState<{ item: PrasadItem; punya: boolean; key: number } | null>(null);
  // punya once per deity per visit: offering again is devotion, not a points farm
  const prasadPunya = useRef<Set<string>>(new Set());

  const soundRef = useRef(true);
  const songRef = useRef<HTMLAudioElement | null>(null);
  const bellIc = useRef<HTMLImageElement>(null);
  const flowerIc = useRef<HTMLImageElement>(null);
  const conchIc = useRef<HTMLImageElement>(null);

  useEffect(() => { preloadTempleSounds(); }, []);

  const swing = (el: HTMLElement | null) => el?.animate(
    [{ transform: "none" }, { transform: "rotate(16deg)", offset: 0.2 }, { transform: "rotate(-12deg)", offset: 0.45 }, { transform: "rotate(6deg)", offset: 0.7 }, { transform: "none" }],
    { duration: 700, easing: "ease" },
  );

  // ── darshan: complete once the diya is lit AND the aarti is offered ──
  function check(l: boolean, a: boolean) {
    if (l && a && !blessed) {
      setBlessed(true);
      addPunya(21, "darshan");
      haptic([20, 40, 20, 40, 60]);
      // the pulse above is this moment's haptic; the bell follows the shrine's speaker
      showPunya(21, { reason: "Aarti offered", haptic: false, sound: soundRef.current });
    }
  }

  // the flame catching: a light touch as the wick takes, then the soft whoosh
  // and a firmer tap as the flame rises
  function flameCatch() {
    haptic("light");
    window.setTimeout(() => feel("diyaLit", { sound: soundRef.current }), 90);
  }

  function light(v: boolean) {
    setLit(v);
    if (v && !lit) { flameCatch(); check(true, aarti); }
  }

  // the aarti offered all the way through: the bell and a shower of flowers,
  // once per deity per visit
  const aartiDoneFor = useRef<Set<string>>(new Set());
  function aartiComplete() {
    if (aartiDoneFor.current.has(deity.id)) return;
    aartiDoneFor.current.add(deity.id);
    shower(24);
    swing(bellIc.current);
    showAartiComplete({ deity: DEITY_NAMES[deity.id] ?? deity.name, art: `/spot/deity-${deity.id}.webp`, sound: soundRef.current });
  }
  const aartiCompleteRef = useRef(aartiComplete);
  aartiCompleteRef.current = aartiComplete;

  // flowers fall, land on the shrine floor and stay there (a gentle pile, capped)
  function shower(n = 16) {
    const next: Falling[] = Array.from({ length: n }, () => {
      const rot = Math.random() * 360;
      return {
        id: ++petalSeq,
        x: 8 + Math.random() * 84,
        slug: flowerSet[Math.floor(Math.random() * flowerSet.length)],
        rot,
        spin: rot + 120 + Math.random() * 240,
        land: 80 + Math.random() * 12,
        dur: 2200 + Math.random() * 1400,
        delay: Math.random() * 500,
      };
    });
    setFalling((f) => [...f, ...next]);
  }
  function landed(p: Falling) {
    setFalling((f) => f.filter((x) => x.id !== p.id));
    setFloor((fl) => {
      const nx = [...fl, { id: p.id, x: p.x, slug: p.slug, spin: p.spin, land: p.land, scale: 0.8 + Math.random() * 0.25 }];
      return nx.length > FLOOR_CAP ? nx.slice(nx.length - FLOOR_CAP) : nx;
    });
  }

  function ringBell(soft = false) {
    swing(bellIc.current);
    if (soundRef.current) bell(700, 1.4, soft ? 0.1 : 0.2);
    if (!soft) haptic([10, 30, 10]);
  }
  function offerFlowers() { swing(flowerIc.current); shower(); haptic(10); }
  function blowConch() { swing(conchIc.current); if (soundRef.current) conch(); haptic([14, 40, 14]); }

  function offerPrasad(item: PrasadItem) {
    setPrasadOpen(false);
    setOffered({ item, key: Date.now() });
    if (soundRef.current) ting();
    haptic([10, 30, 10]);
    const first = !prasadPunya.current.has(deity.id);
    if (first) {
      prasadPunya.current.add(deity.id);
      addPunya(11, "prasad");
      // the ting and the pulse above already marked the offering
      showPunya(11, { reason: "Prasad offered", haptic: false, sound: false });
    }
    setPrasadNote({ item, punya: first, key: Date.now() });
  }
  // the note in the line gives way again on its own
  useEffect(() => {
    if (!prasadNote) return;
    const id = window.setTimeout(() => setPrasadNote(null), 3600);
    return () => window.clearTimeout(id);
  }, [prasadNote]);

  // ── the aarti song is started inside the tap handler: browsers only allow
  // audio that begins from a user gesture ──
  function stopSong() {
    const a = songRef.current;
    if (a) { a.pause(); a.src = ""; songRef.current = null; }
  }
  function startSong(id: string) {
    stopSong();
    setAudioMsg("");
    // The aarti recordings are third-party audio we hold no licence for, so
    // iOS plays none of it (App Store guideline 5.2.3, the same ground Live
    // Darshan was removed on). The ritual still performs; only sound is withheld.
    if (isIosApp()) return;
    const a = new Audio(`/aarti/${id}.mp3`);
    // played through once is "Aarti complete"; then it goes round again
    a.loop = false;
    a.onended = () => {
      if (songRef.current !== a) return;
      aartiCompleteRef.current();
      a.currentTime = 0;
      void a.play().catch(() => undefined);
    };
    a.volume = 0.9;
    a.muted = !soundRef.current;
    a.onerror = () => setAudioMsg("missing");
    songRef.current = a;
    a.play().catch((e: { name?: string }) => setAudioMsg(e?.name === "NotAllowedError" ? "blocked" : "missing"));
  }
  function retrySong() {
    const a = songRef.current;
    if (!a) { startSong(deity.id); return; }
    a.play().then(() => setAudioMsg("")).catch(() => setAudioMsg("blocked"));
  }

  function toggleAarti() {
    if (aarti) { setAarti(false); stopSong(); return; }
    setAarti(true);
    startSong(deity.id);
    if (!lit) { setLit(true); flameCatch(); }     // the aarti begins with the diya lit
    if (soundRef.current) conch();
    haptic([14, 40, 14]);
    shower(12);
    check(true, true);
  }

  // while the aarti plays, the bell keeps time and flowers are offered at intervals
  const ringRef = useRef(ringBell);
  const showerRef = useRef(shower);
  ringRef.current = ringBell;
  showerRef.current = shower;
  useEffect(() => {
    if (!aarti) return;
    // no recording playing through: the aarti counts as complete after a while
    const done = window.setTimeout(() => {
      const a = songRef.current;
      if (!a || a.paused || a.error) aartiCompleteRef.current();
    }, AARTI_FALLBACK_MS);
    const b = window.setInterval(() => ringRef.current(true), 2600);
    const f = window.setInterval(() => showerRef.current(10), 9000);
    return () => { window.clearTimeout(done); window.clearInterval(b); window.clearInterval(f); };
  }, [aarti]);

  // the song stops when the screen closes
  useEffect(() => () => stopSong(), []);

  function toggleSound() {
    const next = !sound;
    soundRef.current = next;
    setSound(next);
    if (songRef.current) songRef.current.muted = !next;
    haptic(6);
  }

  function pickDeity(id: string) {
    stopSong();
    setAarti(false);
    setBlessed(false);
    setLit(false);
    setFalling([]);
    setFloor([]);
    setAudioMsg("");
    // another deity's shrine starts with an empty plate
    setOffered(null);
    setPrasadNote(null);
    setPickedId(id);
    setDeity(id);
    haptic(10);
    setSheet(false);
  }

  const deityName = hi ? deity.deva : deity.name;
  const aartiTitle = hi ? `${deity.deva} की आरती` : deity.aarti;

  let line: ReactNode;
  if (prasadNote) {
    const n = prasadNote;
    line = (
      <>
        <i className={s.lineArt}><PrasadVisual item={n.item} size={36} /></i>
        <span data-i18n-new>
          <b>{t(`${n.item.name} offered`, `${n.item.name} अर्पित`)}</b>
          <small className={hi ? "font-deva" : undefined}>
            {n.punya ? t(`To ${deity.name}, +11 punya`, `${deity.deva} को, +11 पुण्य`) : t(`To ${deity.name}`, `${deity.deva} को`)}
          </small>
        </span>
      </>
    );
  } else if (aarti && !ios) {
    const sub = blessed
      ? t("Darshan complete, +21 punya", "दर्शन सम्पूर्ण, +21 पुण्य")
      : audioMsg === "missing" ? t(`Aarti audio for ${deity.name} is coming soon`, `${deity.deva} की आरती का स्वर जल्द आएगा`)
      : audioMsg === "blocked" ? t("Tap play to hear the aarti", "आरती सुनने के लिए चलाएँ दबाएँ")
      : t("Aarti playing", "आरती चल रही है");
    line = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/mandir/aarti-thali.webp" alt="" />
        <span>
          <b className={hi ? "font-deva" : undefined}>{ios ? t("Aarti", "आरती") : aartiTitle}</b>
          <small className={hi ? "font-deva" : undefined}>{sub}</small>
        </span>
        {audioMsg === "blocked" ? (
          <button className={s.pause} onClick={retrySong} aria-label={t("Play aarti", "आरती चलाएँ")}><Play size={18} weight="fill" /></button>
        ) : (
          <button className={s.pause} onClick={toggleAarti} aria-label={t("Stop aarti", "आरती रोकें")}><Pause size={18} weight="fill" /></button>
        )}
      </>
    );
  } else if (blessed) {
    line = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spot/darshan-done.webp" alt="" />
        <span>
          <b className={hi ? "font-deva" : undefined}>{t("Darshan complete", "दर्शन सम्पूर्ण")}</b>
          <small className={hi ? "font-deva" : undefined}>{t(`${deity.name} blesses you, +21 punya`, `${deity.deva} का आशीर्वाद, +21 पुण्य`)}</small>
        </span>
      </>
    );
  } else if (aarti) {
    // iOS: no now-playing strip while the aarti runs, as before - no aarti
    // audio plays there (see startSong), so there is nothing to show or pause.
    line = null;
  } else {
    line = <p className={hi ? "font-deva" : undefined}>{lit ? t("Now begin the aarti", "अब आरती शुरू कीजिए") : t("Light the lamp, then begin the aarti", "दीया जलाइए, फिर आरती शुरू कीजिए")}</p>;
  }

  const sheetStyle = { "--sheet-bg": "#FFFBF4", "--sheet-grab": "#EAD9BD", "--sheet-scrim": "rgba(40,18,8,.45)" } as CSSProperties;

  return (
    <div className={s.screen}>
      <div className={s.head}>
        <button className={s.ic} onClick={back} aria-label={t("Back", "वापस")}><CaretLeft size={20} weight="bold" /></button>
        <button className={`${s.god} ${hi ? "font-deva" : ""}`} onClick={() => { haptic(8); setSheet(true); }}>
          <span>{deityName}</span><CaretDown size={14} weight="bold" />
        </button>
        <button className={s.ic} onClick={toggleSound} aria-label={sound ? t("Sound on", "ध्वनि चालू") : t("Sound off", "ध्वनि बंद")}>
          {sound ? <SpeakerHigh size={21} /> : <SpeakerSlash size={21} />}
        </button>
      </div>

      {/* the shrine is the whole scene; dim until a diya is lit */}
      <div className={`${s.scene} ${lit ? s.lit : ""} ${aarti ? s.aarti : ""}`}>
        <div className={s.shrine}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.bg} src="/mandir/shrine-bg.webp" alt="" />
          <div className={s.deity}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={deity.id} src={`/spot/deity-${deity.id}.webp`} alt={deity.name} />
          </div>

          <div className={s.floor} aria-hidden>
            {floor.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={`/mandir/flowers/${p.slug}.webp`} alt=""
                style={{ left: `calc(${p.x}% - 12px)`, top: `calc(${p.land}% - 12px)`, transform: `rotate(${p.spin}deg) scale(${p.scale})` }} />
            ))}
          </div>
          <div className={s.petals} aria-hidden>
            {falling.map((p) => (
              <span key={p.id} className={s.fall}
                style={{
                  left: `${p.x}%`,
                  "--land": `${p.land}%`, "--rot": `${p.rot}deg`, "--spin": `${p.spin}deg`,
                  "--dur": `${p.dur}ms`, "--delay": `${p.delay}ms`,
                } as CSSProperties}
                onAnimationEnd={(e) => { if (e.target === e.currentTarget) landed(p); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/mandir/flowers/${p.slug}.webp`} alt="" />
              </span>
            ))}
          </div>

          <div className={s.dim} />

          {/* the aarti thali circles before the deity, its agarbatti lit */}
          <span className={s.thali} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mandir/aarti-thali.webp" alt="" />
            {TIPS.map(([x, y]) => (
              <span key={`${x}-${y}`} style={{ left: `${x}%`, top: `${y}%` }} className={s.tip}>
                <i className={s.ember} />
                <i className={s.smoke} style={{ animationDelay: "0s" }} />
                <i className={s.smoke} style={{ animationDelay: "1.1s" }} />
                <i className={s.smoke} style={{ animationDelay: "2.2s" }} />
              </span>
            ))}
          </span>

          <svg width="0" height="0" className={s.defs} aria-hidden>
            <defs>
              <linearGradient id="md-brass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#F6D27A" /><stop offset=".5" stopColor="#C08A33" /><stop offset="1" stopColor="#6E4416" />
              </linearGradient>
              <radialGradient id="md-fouter" cx="50%" cy="80%" r="70%">
                <stop offset="0" stopColor="#FFD75A" /><stop offset=".6" stopColor="#FF9A1F" /><stop offset="1" stopColor="#E5531A" />
              </radialGradient>
              <radialGradient id="md-finner" cx="50%" cy="75%" r="70%">
                <stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#FFF1A8" />
              </radialGradient>
            </defs>
          </svg>
          {/* the offered prasad, set down on the platform before the deity */}
          {offered && (
            <span key={offered.key} className={s.prasad} aria-hidden>
              <PrasadThali item={offered.item} />
            </span>
          )}

          <ShrineDiya side="l" onTap={() => light(true)} label={t("Light the lamp", "दीया जलाइए")} />
          <ShrineDiya side="r" onTap={() => light(true)} label={t("Light the lamp", "दीया जलाइए")} />
        </div>
      </div>

      {/* one quiet line: what to do next, the aarti now playing, or the blessing */}
      <div className={s.line}>{line}</div>

      <div className={`${s.acts} ${hi ? "font-deva" : ""}`}>
        <button className={lit ? s.on : ""} onClick={() => light(!lit)}>
          <i>
            <svg viewBox="0 0 60 44" width="34" aria-hidden>
              <path d="M30 2 C36 12 38 18 30 24 C22 18 24 12 30 2Z" className={s.fl} />
              <path d="M4 26 Q30 22 56 26 Q52 42 30 43 Q8 42 4 26Z" fill="#B9822E" />
              <ellipse cx="30" cy="26" rx="26" ry="3.5" fill="#6E4416" />
            </svg>
          </i>
          <span>{t("Lamp", "दीया")}</span>
        </button>
        <button onClick={() => ringBell()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <i><img ref={bellIc} src="/mandir/inst/bell.webp" alt="" /></i>
          <span>{t("Bell", "घंटी")}</span>
        </button>
        <button onClick={offerFlowers}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <i><img ref={flowerIc} src={`/mandir/flowers/${flowerSet[0]}.webp`} alt="" /></i>
          <span>{t("Flowers", "फूल")}</span>
        </button>
        <button onClick={() => { haptic(8); setPrasadOpen(true); }}>
          <i><ThaliIcon /></i>
          <span>{t("Prasad", "प्रसाद")}</span>
        </button>
        <button onClick={blowConch}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <i><img ref={conchIc} src="/mandir/inst/shankh.webp" alt="" /></i>
          <span>{t("Conch", "शंख")}</span>
        </button>
        <button className={aarti ? s.on : ""} onClick={toggleAarti}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <i><img src="/mandir/aarti-thali.webp" alt="" /></i>
          <span>{t("Aarti", "आरती")}</span>
        </button>
      </div>

      {/* Prasad: the deity's traditional bhog, one tap to offer */}
      <BottomSheet open={prasadOpen} onClose={() => setPrasadOpen(false)} style={sheetStyle}
        title={<span className={hi ? "font-deva" : undefined}>{t("Offer prasad", "प्रसाद अर्पित करें")}</span>}>
        <div className={`${s.prasads} no-scrollbar`} data-i18n-new>
          {prasadFor(deity.id).map((it) => (
            <button key={it.id} className={s.ppick} onClick={() => offerPrasad(it)}>
              <i><PrasadVisual item={it} size={34} /></i>
              <span>
                <b>{it.name}</b>
                <small>{it.note}</small>
              </span>
              <em className={hi ? "font-deva" : undefined}>{t("Offer", "अर्पित करें")}</em>
            </button>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} style={sheetStyle}
        title={<span className={hi ? "font-deva" : undefined}>{t("Choose your deity", "अपने देवता चुनें")}</span>}>
        <div className={`${s.grid} no-scrollbar`}>
          {gods.map((g) => (
            <button key={g.id} className={`${s.gpick} ${g.id === deity.id ? s.on : ""}`} onClick={() => pickDeity(g.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <i><img src={`/spot/deity-${g.id}.webp`} alt="" /></i>
              <span className={hi ? "font-deva" : undefined}>{hi ? g.deva : g.name}</span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

/** One prasad item's picture: its illustration, its icon, or drawn laddoos. */
function PrasadVisual({ item, size }: { item: PrasadItem; size: number }) {
  if (item.img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.img} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: "contain" }} />;
  }
  if (item.icon) return <Iconify icon={item.icon} width={size} height={size} />;
  if (item.drawn) return <Laddoos tint={item.drawn.tint} size={size} />;
  return null;
}

/** Three laddoos stacked as on a thali: no emoji or illustration of one exists. */
function Laddoos({ tint, size }: { tint: string; size: number }) {
  const id = `md-laddoo-${tint.slice(1)}`;
  const ball = (cx: number, cy: number) => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r="9" fill={`url(#${id})`} />
      {[[-3, -3], [2, -4], [4, 1], [-1, 2], [-4, 3], [1, 5]].map(([dx, dy], k) => (
        <circle key={k} cx={cx + dx} cy={cy + dy} r="0.9" fill="rgba(255,255,255,0.35)" />
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 40 34" width={size} height={size * 0.85} aria-hidden>
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#FFE3A8" />
          <stop offset="0.45" stopColor={tint} />
          <stop offset="1" stopColor="#7A3E10" />
        </radialGradient>
      </defs>
      {ball(11, 24)}
      {ball(29, 24)}
      {ball(20, 11)}
    </svg>
  );
}

/** The brass thali set before the deity, on a banana leaf, carrying the prasad. */
function PrasadThali({ item }: { item: PrasadItem }) {
  return (
    <>
      <svg viewBox="0 0 100 60" className={s.plate} aria-hidden>
        <defs>
          <linearGradient id="md-prasad-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3CF7A" />
            <stop offset="1" stopColor="#9A6420" />
          </linearGradient>
        </defs>
        <ellipse cx="50" cy="44" rx="48" ry="13" fill="url(#md-prasad-rim)" />
        <ellipse cx="50" cy="42" rx="41" ry="9.5" fill="#E3B866" />
        <path d="M18 42 Q50 26 84 40 Q50 52 18 42 Z" fill="#4F8A3A" />
        <path d="M20 42 Q50 38 82 40" stroke="#88B866" strokeWidth="0.8" fill="none" />
      </svg>
      <span className={s.food}><PrasadVisual item={item} size={44} /></span>
    </>
  );
}

/** A small brass thali with laddoos, for the Prasad ritual button. */
function ThaliIcon() {
  return (
    <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden>
      <defs>
        <linearGradient id="md-thali-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9BD5E" />
          <stop offset="1" stopColor="#8E5A1C" />
        </linearGradient>
        <radialGradient id="md-thali-laddoo" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#FFE3A8" />
          <stop offset="0.45" stopColor="#F2A33A" />
          <stop offset="1" stopColor="#7A3E10" />
        </radialGradient>
      </defs>
      <ellipse cx="24" cy="34" rx="20" ry="6.5" fill="url(#md-thali-rim)" />
      <ellipse cx="24" cy="33" rx="16.5" ry="4.6" fill="#F2D08A" />
      <circle cx="17.5" cy="28.5" r="5.2" fill="url(#md-thali-laddoo)" />
      <circle cx="30.5" cy="28.5" r="5.2" fill="url(#md-thali-laddoo)" />
      <circle cx="24" cy="21.5" r="5.2" fill="url(#md-thali-laddoo)" />
    </svg>
  );
}

/** A brass diya on the shrine platform, with a tall layered flame once lit. */
function ShrineDiya({ side, onTap, label }: { side: "l" | "r"; onTap: () => void; label: string }) {
  return (
    <button className={`${s.diya} ${side === "l" ? s.left : s.right}`} onClick={onTap} aria-label={label}>
      <i className={s.glow} />
      <svg viewBox="0 0 120 100" aria-hidden>
        <g transform={side === "r" ? "translate(120 0) scale(-1 1)" : undefined}>
          <g className={s.fire} style={{ transformOrigin: "96px 66px" }}>
            <path d="M96 4 C112 26 116 46 96 66 C76 46 80 26 96 4Z" fill="url(#md-fouter)" />
            <path d="M96 24 C105 38 107 50 96 64 C85 50 87 38 96 24Z" fill="url(#md-finner)" />
            <ellipse cx="96" cy="63" rx="4" ry="3" fill="#7DB2FF" opacity=".75" />
          </g>
          <path d="M95 63 L97 63 L99 72 L93 72Z" fill="#2B1A0C" />
          <path d="M6 70 Q50 64 92 68 Q106 69 116 64 Q108 78 92 82 Q70 98 40 96 Q12 92 6 70Z" fill="url(#md-brass)" />
          <path d="M10 70 Q50 65 104 69 Q98 74 88 74 Q50 78 10 70Z" fill="#5A3510" />
          <path d="M14 82 Q46 90 86 84" stroke="#FFE6A8" strokeWidth="2.2" fill="none" opacity=".55" />
        </g>
      </svg>
    </button>
  );
}
