"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  CalendarDots, CaretDown, CaretLeft, CaretRight, Check, CircleNotch, Export, HandTap, Star,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { useCatalog, getNakshatraSyllables, getBabyNames, type NakshatraSyl, type BabyName } from "@/lib/catalog";
import { NAKSHATRA_SYLLABLES, BABY_NAMES } from "@/lib/demo";
import { PlaceInput } from "../place-input";
import s from "./naamkaran.module.css";

type G = "m" | "f" | "all";
type Nak = NakshatraSyl;
type Name = BabyName;
type Found = { nak: string; pada: number };
type SheetKind = null | "star" | "snd" | "form" | "name";

// English mode names each birth star by its star, as the Kundli page does.
// Keyed by the nakshatra in canonical order so a catalog spelling difference
// still lands on the right star.
const CANON: [string, string][] = [
  ["ashwini", "Sheratan"], ["bharani", "Musca"], ["krittika", "Pleiades"], ["rohini", "Aldebaran"],
  ["mrigashira", "Meissa"], ["ardra", "Betelgeuse"], ["punarvasu", "Pollux"], ["pushya", "Asellus"],
  ["ashlesha", "Hydra"], ["magha", "Regulus"], ["purvaphalguni", "Zosma"], ["uttaraphalguni", "Denebola"],
  ["hasta", "Corvus"], ["chitra", "Spica"], ["swati", "Arcturus"], ["vishakha", "Zubenelgenubi"],
  ["anuradha", "Dschubba"], ["jyeshtha", "Antares"], ["mula", "Shaula"], ["purvaashadha", "Kaus Media"],
  ["uttaraashadha", "Nunki"], ["shravana", "Altair"], ["dhanishta", "Delphinus"], ["shatabhisha", "Sadachbia"],
  ["purvabhadrapada", "Markab"], ["uttarabhadrapada", "Alpheratz"], ["revati", "Pisces"],
];
const norm = (n: string) => n.toLowerCase().replace(/[^a-z]/g, "");
const canonIndex = (n: string) => CANON.findIndex(([k]) => k === norm(n));

const FIRST_MEANING = (m: string) => m.split(/[,;]/)[0].trim();

export function NaamkaranScreen() {
  const { back, haptic, profile, lang } = useApp();
  const hi = lang === "hi";
  const t = (en: string, h: string) => (hi ? h : en);

  const naks = useCatalog(getNakshatraSyllables, NAKSHATRA_SYLLABLES);
  const names = useCatalog(getBabyNames, BABY_NAMES);

  const starOf = (k: Nak, i: number) => {
    if (hi) return k.deva || k.name;
    const ci = canonIndex(k.name);
    return CANON[ci >= 0 ? ci : i]?.[1] ?? k.name;
  };
  const findNak = (name: string | null | undefined): Nak | undefined => {
    if (!name) return undefined;
    const direct = naks.find((n) => norm(n.name) === norm(name));
    if (direct) return direct;
    const ci = canonIndex(name);
    return ci >= 0 ? naks[ci] : undefined;
  };

  const mineName = profile?.nakshatra?.split(" (")[0] ?? null;
  const mine = findNak(mineName);

  const [nakName, setNakName] = useState<string | null>(null);
  const [gender, setGender] = useState<G>("all");
  const [sound, setSound] = useState<number | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [picked, setPicked] = useState<Name | null>(null);
  const [tip, setTip] = useState(false);

  // birth details (the "don't know the birth star" route)
  const [dob, setDob] = useState("");
  const [tob, setTob] = useState("");
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    try { setTip(!localStorage.getItem("nm-hint-seen")); } catch { /* storage off */ }
  }, []);

  const nak = findNak(nakName) ?? mine ?? naks[0];
  const nakIdx = Math.max(0, naks.indexOf(nak));
  const syl = nak?.syl ?? [];
  const syld = nak?.syld ?? [];

  const byGender = useMemo(() => names.filter((x) => gender === "all" || x.g === gender), [names, gender]);
  const groups = syl.map((sy, i) => ({ i, s: sy, d: syld[i] ?? sy, items: byGender.filter((x) => x.syl === sy) }));
  const snd = sound !== null && groups[sound]?.items.length ? sound : null;
  const list = groups.filter((g) => snd === null || g.i === snd).flatMap((g) => g.items);

  const nameOf = (x: Name) => (hi ? x.deva ?? x.n : x.n);
  const meaningOf = (x: Name) => (hi ? x.mh : x.m);
  const soundLabel = (i: number) => (hi ? syld[i] ?? syl[i] : syl[i]);

  function openSheet(k: SheetKind) { haptic(8); setErr(null); setSheet(k); }
  function closeSheet() { setSheet(null); }

  function pickStar(n: Nak) {
    setNakName(n.name); setSound(null); setFound(null);
    haptic(12); closeSheet();
  }
  function pickGender(g: G) { setGender(g); setSound(null); haptic(8); }

  function openName(x: Name) {
    try { localStorage.setItem("nm-hint-seen", "1"); } catch { /* storage off */ }
    setTip(false);
    setPicked(x);
    openSheet("name");
  }

  async function share(text: string) {
    haptic(12);
    try {
      if (navigator.share) { await navigator.share({ title: t("Baby Names", "नामकरण"), text }); return; }
      await navigator.clipboard.writeText(text);
    } catch { /* dismissed */ }
  }
  const shareList = () => {
    const star = starOf(nak, nakIdx);
    const top = list.slice(0, 12).map(nameOf).join(", ");
    void share(hi
      ? `${star} नक्षत्र में जन्मे शिशु के लिए नाम: ${top}`
      : `Names for a baby born under ${star}: ${top}`);
  };

  async function findStar() {
    if (!dob || busy) return;
    setBusy(true); setErr(null);
    try {
      const q = new URLSearchParams({ dob, ...(tob && { tob }), ...(place && { place }) });
      const res = await fetch(`/api/kundli?${q}`);
      if (!res.ok) throw new Error();
      const k = await res.json();
      const got = findNak(k?.moon?.nakshatra);
      if (!got) throw new Error();
      const pada = Number(k.moon.pada) || 1;
      setNakName(got.name);
      setFound({ nak: got.name, pada });
      // land on the baby's own sound when it has names; otherwise all of them
      const sy = got.syl[pada - 1];
      setSound(sy && byGender.some((x) => x.syl === sy) ? pada - 1 : null);
      haptic([20, 40, 20]);
      closeSheet();
    } catch {
      setErr(t("Could not work that out. Check the date and place.", "गणना नहीं हो सकी। तिथि और स्थान जाँचें।"));
    } finally {
      setBusy(false);
    }
  }

  const nameBtn = (x: Name, n: number) => (
    <button
      key={`${x.n}-${x.g}`}
      onClick={() => openName(x)}
      className={`${s.name} ${x.g === "f" ? s.girl : s.boy}`}
      style={{ animationDelay: `${n * 35}ms` }}
    >
      <span className={hi ? "font-deva" : undefined}>{nameOf(x)}</span>
      <small className={hi ? "font-deva" : undefined}>{FIRST_MEANING(meaningOf(x))}</small>
    </button>
  );

  const girls = list.filter((x) => x.g === "f");
  const boys = list.filter((x) => x.g === "m");
  const SEG: [G, string][] = [["f", t("Girl", "लड़की")], ["m", t("Boy", "लड़का")], ["all", t("Both", "दोनों")]];
  const segIdx = SEG.findIndex(([g]) => g === gender);

  const sheetStyle = { "--sheet-bg": "#fff", "--sheet-grab": "#EDE6DA", "--sheet-scrim": "rgba(20,16,30,.38)" } as CSSProperties;
  const starTok = (
    <button className={s.tok} onClick={() => openSheet("star")}>
      <Star size={20} weight="fill" className={s.stari} />
      <span className={hi ? "font-deva" : undefined}>{starOf(nak, nakIdx)}</span>
      <CaretDown size={16} weight="bold" className={s.car} />
    </button>
  );
  const sndTok = (
    <button className={s.tok} onClick={() => openSheet("snd")}>
      <span className={hi ? "font-deva" : undefined}>
        {snd === null ? t("any sound", "कोई भी ध्वनि") : `“${soundLabel(snd)}”`}
      </span>
      <CaretDown size={16} weight="bold" className={s.car} />
    </button>
  );

  return (
    <div className={s.screen}>
      <div className={s.head}>
        <button onClick={back} aria-label={t("Back", "वापस")} className={s.ic}><CaretLeft size={20} weight="bold" /></button>
        <h1 className={`${s.title} ${hi ? "font-deva" : ""}`}>{t("Baby Names", "नामकरण")}</h1>
        <button onClick={shareList} aria-label={t("Share", "साझा करें")} className={s.ic}><Export size={20} /></button>
      </div>

      <div className={`${s.scroll} no-scrollbar`}>
        <section>
          {hi ? (
            <p className={`${s.ask} font-deva`}>{starTok} नक्षत्र में जन्मे शिशु के लिए {sndTok} से शुरू होने वाले नाम</p>
          ) : (
            <p className={s.ask}>Names for a baby born under {starTok} starting with {sndTok}</p>
          )}
          <div className={s.seg} data-g={gender}>
            <i className={s.thumb} style={{ transform: `translateX(${segIdx * 100}%)` }} />
            {SEG.map(([g, l]) => (
              <button key={g} onClick={() => pickGender(g)} className={`${g === gender ? s.on : ""} ${hi ? "font-deva" : ""}`}>{l}</button>
            ))}
          </div>
        </section>

        {tip && list.length > 0 && (
          <p className={`${s.tip} ${hi ? "font-deva" : ""}`}>
            <HandTap size={18} weight="bold" />{t("Tap a name for its full meaning", "पूरा अर्थ देखने के लिए किसी नाम पर दबाएँ")}
          </p>
        )}

        {gender === "all" ? (
          <div className={s.cols}>
            <div className={s.girl}>
              <h4 className={hi ? "font-deva" : undefined}>{t("Girls", "लड़कियाँ")}</h4>
              {girls.length ? girls.map(nameBtn) : <p className={hi ? "font-deva" : undefined}>{t("No names yet", "अभी कोई नाम नहीं")}</p>}
            </div>
            <div className={s.boy}>
              <h4 className={hi ? "font-deva" : undefined}>{t("Boys", "लड़के")}</h4>
              {boys.length ? boys.map(nameBtn) : <p className={hi ? "font-deva" : undefined}>{t("No names yet", "अभी कोई नाम नहीं")}</p>}
            </div>
          </div>
        ) : (
          <div className={s.flow}>
            {list.length ? list.map(nameBtn) : (
              <p className={hi ? "font-deva" : undefined}>{t("No names for this sound yet.", "इस ध्वनि के लिए अभी कोई नाम नहीं है।")}</p>
            )}
          </div>
        )}
      </div>

      {/* birth star */}
      <BottomSheet open={sheet === "star"} onClose={closeSheet} style={sheetStyle}
        title={<span className={hi ? "font-deva" : undefined}>{t("Birth star", "जन्म नक्षत्र")}</span>}>
        <div className={`${s.opts} no-scrollbar`}>
          <button className={`${s.opt} ${s.dk}`} onClick={() => setSheet("form")}>
            <span className={s.opti}><CalendarDots size={22} /></span>
            <b className={hi ? "font-deva" : undefined}>
              {t("Don't know the birth star?", "जन्म नक्षत्र नहीं पता?")}
              <small>{t("Find it from the date, time and place of birth", "जन्म की तिथि, समय और स्थान से जानें")}</small>
            </b>
            <CaretRight size={15} weight="bold" />
          </button>
          {naks.map((k, i) => {
            const on = k.name === nak?.name;
            return (
              <button key={k.name} className={`${s.opt} ${on ? s.on : ""}`} onClick={() => pickStar(k)}>
                <b className={hi ? "font-deva" : undefined}>
                  {starOf(k, i)}
                  {mine && k.name === mine.name && <small>{t("Your own", "आपका अपना")}</small>}
                </b>
                <Check size={18} weight="bold" className={s.tick} />
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* first sound */}
      <BottomSheet open={sheet === "snd"} onClose={closeSheet} style={sheetStyle}
        title={<span className={hi ? "font-deva" : undefined}>{t("First sound of the name", "नाम की पहली ध्वनि")}</span>}>
        <div className={`${s.opts} no-scrollbar`}>
          <button className={`${s.sopt} ${snd === null ? s.on : ""}`} onClick={() => { setSound(null); haptic(12); closeSheet(); }}>
            <span className={`${s.sbig} ${s.sall} ${hi ? "font-deva" : ""}`}>{t("All", "सभी")}</span>
            <span className={s.speek}><small className={hi ? "font-deva" : undefined}>{t("Every sound", "हर ध्वनि")}</small></span>
            <Check size={18} weight="bold" className={s.tick} />
          </button>
          {groups.map((g) => {
            const has = g.items.length > 0;
            const peek = g.items.slice(0, 2).map(nameOf).join(hi ? " और " : " and ");
            const babys = found && found.nak === nak.name && found.pada - 1 === g.i;
            return (
              <button key={`${g.s}-${g.i}`} disabled={!has}
                className={`${s.sopt} ${snd === g.i ? s.on : ""} ${has ? "" : s.empty}`}
                onClick={() => { setSound(g.i); haptic(12); closeSheet(); }}>
                <span className={`${s.sbig} ${hi ? "font-deva" : ""}`}>{hi ? g.d : g.s}</span>
                <span className={s.speek}>
                  {babys && <em className={hi ? "font-deva" : undefined}>{t("Your baby’s sound", "आपके शिशु की ध्वनि")}</em>}
                  <small className={hi ? "font-deva" : undefined}>
                    {has ? t(`Like ${peek}`, `जैसे ${peek}`) : t("No names yet", "अभी कोई नाम नहीं")}
                  </small>
                </span>
                <Check size={18} weight="bold" className={s.tick} />
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* birth details */}
      <BottomSheet open={sheet === "form"} onClose={closeSheet} style={sheetStyle}
        title={<span className={hi ? "font-deva" : undefined}>{t("Baby's birth details", "शिशु का जन्म विवरण")}</span>}>
        <div className={`${s.form} ${hi ? "font-deva" : ""}`}>
          <label><span>{t("Date of birth", "जन्म तिथि")}</span>
            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></label>
          <label><span>{t("Time of birth", "जन्म समय")}</span>
            <input type="time" value={tob} onChange={(e) => setTob(e.target.value)} /></label>
          <label><span>{t("Place of birth", "जन्म स्थान")}</span>
            <PlaceInput value={place} onChange={setPlace} placeholder={t("City or town", "शहर या कस्बा")} hi={hi} /></label>
          <p>{t("The birth star depends on the exact time and place, so give both if you can.",
                "जन्म नक्षत्र सही समय और स्थान पर निर्भर करता है, इसलिए हो सके तो दोनों भरें।")}</p>
          {err && <p className={s.err}>{err}</p>}
          <button className={s.go} onClick={findStar} disabled={!dob || busy}>
            {busy && <CircleNotch size={18} weight="bold" className="animate-spin" />}
            <span>{busy ? t("Working it out…", "गणना हो रही है…") : t("Find the birth star", "जन्म नक्षत्र जानें")}</span>
          </button>
        </div>
      </BottomSheet>

      {/* a name's own sheet */}
      <BottomSheet open={sheet === "name"} onClose={closeSheet} style={sheetStyle}>
        {picked && (() => {
          const si = syl.indexOf(picked.syl);
          const sylShown = hi ? (si >= 0 ? syld[si] : undefined) ?? picked.syl : picked.syl;
          const m = meaningOf(picked);
          const lower = hi ? m : m.charAt(0).toLowerCase() + m.slice(1);
          const star = starOf(nak, nakIdx);
          return (
            <div className={`${s.card} ${picked.g === "f" ? s.girl : s.boy} ${hi ? "font-deva" : ""}`}>
              <b>{nameOf(picked)}</b>
              <em>{picked.g === "m" ? t("Boy's name", "लड़के का नाम") : t("Girl's name", "लड़की का नाम")}</em>
              <div className={s.mean}>
                <span>{t("Meaning", "अर्थ")}</span>
                <strong>{m}</strong>
                <p>
                  {hi ? (
                    <>{nameOf(picked)} का अर्थ है “{lower}”। यह <b>{sylShown}</b> से शुरू होता है, जो <b>{star}</b> नक्षत्र में जन्मे शिशु की शुभ ध्वनियों में से एक है, और यह नाम {picked.g === "m" ? "लड़कों" : "लड़कियों"} को दिया जाता है।</>
                  ) : (
                    <>{picked.n} means “{lower}”. It begins with <b>{sylShown}</b>, one of the lucky sounds for a baby born under <b>{star}</b>, and is given to {picked.g === "m" ? "boys" : "girls"}.</>
                  )}
                </p>
              </div>
              <button className={s.go} onClick={() => { void share(hi ? `${nameOf(picked)}: ${m}` : `${picked.n}, meaning “${lower}”`); closeSheet(); }}>
                <span>{t("Share this name", "यह नाम साझा करें")}</span>
              </button>
            </div>
          );
        })()}
      </BottomSheet>
    </div>
  );
}
