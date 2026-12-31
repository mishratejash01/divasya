"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, Bank, CalendarBlank, CalendarCheck, CaretDown, CaretLeft, Check, CheckCircle, ClipboardText,
  HandsPraying, ImageSquare, MagnifyingGlass, MapPin, Star, Trash, UserPlus, VideoCamera, X, YoutubeLogo,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { logEvent } from "@/lib/chat";
import { supabaseBrowser } from "@/lib/supabase";
import { money } from "@/lib/shop";
import { conch } from "@/lib/sound";
import { ImageLightbox } from "../image-lightbox";
import s from "./devotion.module.css";
import { feel, once, showPaymentSuccess, showPujaBooked, showWalletPayment } from "@/lib/feel";
import { localDay } from "@/lib/feel-moments";

// ---------------------------------------------------------------- types
// The wire shapes served by /api/devotion/catalog — real DevPunya products.
type Pkg = { id: number; name: string; price: number; image: string | null; description: string | null };
type Product = {
  id: number; name: string; description: string | null; startingAt: string | null;
  tithi: string | null; location: string | null; mandir: string | null; rating: number | null;
  image: string | null; images: string[]; packages: Pkg[]; offerings: Pkg[];
};
type Addon = { id: number; name: string; price: number; description: string | null; image: string | null; optional: boolean };
type Catalog = { pujas: Product[]; chadawa: Product[]; savedPhone: string | null };
type Member = { name: string; gotra: string };

const THALI = "/mandir/aarti-thali.webp";
const MARIGOLD = "/mandir/flowers/marigold.webp";

/** The event date split for the calendar leaf and the date line. */
function eventDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return {
    day: d.getDate(),
    month: d.toLocaleDateString("en-IN", { month: "short" }),
    weekday: d.toLocaleDateString("en-IN", { weekday: "short" }),
    date: d,
  };
}

/** "Sun, 20 Dec" */
const shortDate = (e: NonNullable<ReturnType<typeof eventDate>>) => `${e.weekday}, ${e.day} ${e.month}`;

/** Whole days from today to the event, or null once it has passed. */
function daysLeft(iso: string | null): number | null {
  const e = eventDate(iso);
  if (!e) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(e.date); day.setHours(0, 0, 0, 0);
  const n = Math.round((day.getTime() - today.getTime()) / 86400000);
  return n >= 0 ? n : null;
}
const leftLabel = (n: number) => (n === 0 ? "Last day today" : n === 1 ? "1 day left" : `${n} days left`);

const placeOf = (p: Product) => [p.mandir, p.location].filter(Boolean).join(", ");

/**
 * How many sankalp names a package takes, read from its name or description
 * ("Couple", "Family (4 members)"…). Unknown packages keep the old limit of 6.
 */
function pkgSize(x: Pkg): { max: number; known: boolean } {
  const t = `${x.name} ${x.description ?? ""}`.toLowerCase();
  const n = t.match(/(\d+)\s*(person|persons|people|member|members|name|names|devotee|devotees)/);
  if (n) return { max: Math.min(Math.max(Number(n[1]), 1), 6), known: true };
  if (/individual|single|solo|\bself\b/.test(t)) return { max: 1, known: true };
  if (/couple|\bjodi\b|husband|wife/.test(t)) return { max: 2, known: true };
  if (/joint/.test(t)) return { max: 6, known: true };
  if (/family|parivar/.test(t)) return { max: 4, known: true };
  return { max: 6, known: false };
}

/** Offering artwork when the temple partner sends no picture of its own. */
function addonArt(name: string): string {
  const t = name.toLowerCase();
  if (/bel|bilva/.test(t)) return "/mandir/flowers/belpatra.webp";
  if (/deep|diya|dia\b|lamp|jyot/.test(t)) return "/illustrations/diya.png";
  if (/lotus|kamal/.test(t)) return "/mandir/flowers/lotus.webp";
  if (/tulsi/.test(t)) return "/mandir/flowers/tulsi.webp";
  if (/rose|gulab/.test(t)) return "/mandir/flowers/rose.webp";
  if (/phool|flower|mala|garland|pushp/.test(t)) return MARIGOLD;
  return THALI;
}

/** A puja or chadhava paid and booked: the payment screen, then a card with
 *  the date it is booked for and the temple bell. Once per order. */
function bookingDone(name: string, amount: number, o: { orderNo?: string; startingAt?: string | null; chadhava?: boolean; wallet?: boolean } = {}) {
  if (o.orderNo && !once("booked", o.orderNo)) return;
  // paid wholly from the wallet: the red "−₹501" taken from it; otherwise the amount paid
  if (o.wallet) showWalletPayment(Number(amount) || 0, { reason: name });
  else showPaymentSuccess({ amount: Number(amount) || 0, title: name });
  const d = o.startingAt ? new Date(o.startingAt) : null;
  showPujaBooked({ name, date: d && !isNaN(d.getTime()) ? localDay(d) : null, chadhava: o.chadhava });
}

/** Razorpay's checkout script, fetched once and only when it is needed. */
function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const sc = document.createElement("script");
    sc.src = "https://checkout.razorpay.com/v1/checkout.js";
    sc.onload = () => resolve(true);
    sc.onerror = () => resolve(false);
    document.body.appendChild(sc);
  });
}

/** Every picture of an event, the cover first, each once. */
const eventImages = (p: Product): string[] =>
  [...new Set([p.image, ...(p.images ?? [])].filter((x): x is string => !!x))];

/** What a tap on a picture opens: the pictures, which one first, and their name. */
type Zoom = { images: string[]; index: number; alt: string };

async function authToken(): Promise<string | null> {
  const { data } = await supabaseBrowser().auth.getSession();
  return data.session?.access_token ?? null;
}

/* ---------------- Puja + Chadhava (real DevPunya bookings) ---------------- */
export function PujaScreen() {
  const { back, haptic, profile, screen, go, user } = useApp();
  const [tab, setTab] = useState<"puja" | "chadhava">(
    screen.params?.tab === "chadhava" ? "chadhava" : "puja"
  );
  const [cat, setCat] = useState<Catalog | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [sel, setSel] = useState<{ kind: "puja" | "chadhava"; product: Product } | null>(null);
  // the enlarged pictures; owned here, above the cards and the booking page,
  // so its taps can never reach either of them
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const openZoom = (p: Product, index = 0) => {
    const images = eventImages(p);
    if (!images.length) return;
    haptic(6);
    setZoom({ images, index: Math.min(index, images.length - 1), alt: p.name });
  };

  const loadCatalog = useCallback(async () => {
    setLoadErr(false);
    try {
      const token = await authToken();
      const r = await fetch("/api/devotion/catalog", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!r.ok) throw new Error("catalog");
      setCat((await r.json()) as Catalog);
    } catch {
      setLoadErr(true);
    }
  }, []);
  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  const list = tab === "puja" ? cat?.pujas : cat?.chadawa;

  const openBooking = (p: Product) => {
    haptic(10);
    // A booking is a paid order tied to an account: the checkout route needs a
    // bearer token, so a guest who filled the whole page would only discover
    // that at the payment step. Ask here.
    if (!user) { go("signin"); return; }
    setSel({ kind: tab, product: p });
  };

  return (
    <div className={s.pj}>
      <div className={s.head}>
        <button onClick={back} aria-label="Back" className={s.headBack}><CaretLeft size={22} weight="bold" /></button>
        <div className={s.headTitle}>Online Puja</div>
        <button onClick={() => go("orders")} aria-label="My orders" className={s.headBtn}><ClipboardText size={22} /></button>
      </div>

      {/* Pujas / Chadhava: two artwork tiles */}
      <div className={s.tiles}>
        {([["puja", "Pujas", THALI], ["chadhava", "Chadhava", MARIGOLD]] as const).map(([id, label, art]) => (
          <button key={id} data-feel="select" onClick={() => setTab(id)} className={cx(s.tile, tab === id && s.tileOn)}>
            <b>{label}</b>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={art} alt="" />
          </button>
        ))}
      </div>

      <div className={cx(s.scroll, "no-scrollbar")}>
        {/* loading */}
        {!cat && !loadErr && [0, 1].map((i) => <div key={i} className={cx(s.skel, "shimmer")} />)}

        {/* the catalog could not be reached at all */}
        {loadErr && (
          <div className={s.msg}>
            <b>The temple list could not load</b>
            <p>Check your connection and try again. Nothing has been booked or charged.</p>
            <button onClick={loadCatalog} className={s.msgBtn}>Try again</button>
          </div>
        )}

        {/* honest empty state — real events only, never demo data */}
        {cat && list && list.length === 0 && (
          <div className={s.msg}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tab === "puja" ? THALI : MARIGOLD} alt="" />
            <b>{tab === "puja" ? "No upcoming pujas right now" : "No Chadhava offerings right now"}</b>
            <p>Temple events are added through the year. Check back soon, or look at {tab === "puja" ? "Chadhava" : "Pujas"}.</p>
          </div>
        )}

        {/* event cards */}
        {cat && list && list.length > 0 && (
          <div className={s.list}>
            {list.map((p) => {
              // pujas price by package, chadhava by its cheapest offering
              const prices = [...p.packages, ...p.offerings].map((x) => Number(x.price)).filter((n) => n > 0);
              const from = prices.length ? Math.min(...prices) : null;
              const ev = eventDate(p.startingAt);
              const left = daysLeft(p.startingAt);
              const img = p.image ?? p.images?.[0] ?? null;
              const place = placeOf(p);
              return (
                <div key={p.id} className={s.card} role="button" tabIndex={0} onClick={() => openBooking(p)}
                  onKeyDown={(e) => { if (e.key === "Enter") openBooking(p); }}>
                  <div className={s.img}>
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" loading="lazy" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <span className={s.imgArt}><img src={tab === "puja" ? THALI : MARIGOLD} alt="" /></span>
                    )}
                    {ev && (
                      <span className={s.cal}>
                        <span className={s.calTop}><i /><i />{ev.month}</span>
                        <b>{ev.day}</b>
                        <span className={s.calWd}>{ev.weekday}</span>
                      </span>
                    )}
                  </div>
                  <div className={s.body}>
                    <div className={s.name}>{p.name}</div>
                    {p.rating != null && p.rating > 0 && (
                      <div className={s.rate}><Star size={15} weight="fill" /><b>{Number(p.rating).toFixed(1)}</b> rated by devotees</div>
                    )}
                    {place && <div className={s.meta}><MapPin size={17} />{place}</div>}
                    {(ev || p.tithi) && (
                      <div className={s.meta}><CalendarBlank size={17} />{[ev ? shortDate(ev) : null, p.tithi].filter(Boolean).join(", ")}</div>
                    )}
                    <div className={s.gets}>
                      <span><CheckCircle size={16} weight="fill" />In your name</span>
                      <span><CheckCircle size={16} weight="fill" />Video on WhatsApp</span>
                      <span><CheckCircle size={16} weight="fill" />Temple pandits</span>
                    </div>
                    <div className={s.foot}>
                      <div className={s.from}>
                        {from != null && <><span>Starting from</span><b>{money(from)}</b></>}
                      </div>
                      <div className={s.act}>
                        <span className={s.book}>{tab === "puja" ? "Book puja" : "Offer"}</span>
                        {left != null && <span className={s.left}>{leftLabel(left)}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {cat && (
          <section className={s.cta}>
            <div className={s.ctaTxt}>
              <h3>Not sure which puja is right for you?</h3>
              <p>AI Jyotishi reads your birth chart and suggests the puja that fits what you are going through.</p>
              <button onClick={() => go("ai")} className={s.ctaBtn}>Ask AI Jyotishi<ArrowRight size={15} weight="bold" /></button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={THALI} alt="" />
          </section>
        )}
      </div>

      <AnimatePresence>
        {sel && (
          <BookingPage
            kind={sel.kind}
            product={sel.product}
            savedPhone={cat?.savedPhone ?? null}
            defaultName={profile?.name || ""}
            onClose={() => setSel(null)}
            onDone={() => { setSel(null); go("orders"); }}
            onZoom={openZoom}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {zoom && <ImageLightbox images={zoom.images} index={zoom.index} alt={zoom.alt} onClose={() => setZoom(null)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- booking page ---------------- */
function BookingPage({ kind, product, savedPhone, defaultName, onClose, onDone, onZoom }: {
  kind: "puja" | "chadhava";
  product: Product;
  savedPhone: string | null;
  defaultName: string;
  onClose: () => void;
  onDone: () => void;
  /** enlarge the event's pictures, starting at one of them */
  onZoom?: (p: Product, index: number) => void;
}) {
  const { haptic } = useApp();
  // the API's kind spelling for the server routes
  const apiKind = kind === "chadhava" ? "chadhawa" : "puja";

  const [detail, setDetail] = useState<{ product: Product; addons: Addon[] } | null>(null);
  const [step, setStep] = useState<"form" | "paying" | "done">("form");
  const [pkgId, setPkgId] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [members, setMembers] = useState<Member[]>([{ name: defaultName, gotra: "" }]);
  const [phone, setPhone] = useState(savedPhone ?? "");
  const [wish, setWish] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [orderNo, setOrderNo] = useState("");
  // the real wallet balance — offered as payment when there is any
  const [walletBal, setWalletBal] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const token = await authToken();
        if (!token) return;
        const r = await fetch("/api/wallet/summary", { headers: { Authorization: `Bearer ${token}` } });
        if (r.ok) setWalletBal(((await r.json()) as { balance: number }).balance);
      } catch { /* wallet row simply doesn't show */ }
    })();
  }, []);

  // full detail (with add-ons) on open — the listing card travels light
  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const r = await fetch(`/api/devotion/catalog?kind=${apiKind}&id=${product.id}`);
        if (!r.ok) throw new Error();
        const d = (await r.json()) as { product: Product; addons: Addon[] };
        if (on) { setDetail(d); setPkgId(d.product.packages[0]?.id ?? 1); }
      } catch {
        // the listing row is enough to book with; add-ons just stay hidden
        if (on) { setDetail({ product, addons: [] }); setPkgId(product.packages[0]?.id ?? 1); }
      }
    })();
    return () => { on = false; };
  }, [apiKind, product]);

  const p = detail?.product ?? product;
  const extras: (Pkg | Addon)[] = kind === "chadhava" ? p.offerings : (detail?.addons ?? []);
  const pkg = p.packages.find((x) => x.id === pkgId) ?? p.packages[0] ?? null;
  const maxMembers = pkg ? pkgSize(pkg).max : 6;
  // Number() on every price: an upstream API that returns "891" as text would
  // otherwise turn + into concatenation and the total into a monster.
  const extrasTotal = [...picked].reduce((n, id) => {
    const e = extras.find((x) => x.id === id);
    return n + (Number(e?.price) || 0);
  }, 0);
  const total = (Number(pkg?.price) || 0) + extrasTotal;
  const payable = useWallet ? Math.max(0, total - walletBal) : total;

  const phoneOk = /^\d{10}$/.test(phone.replace(/\D/g, "").slice(-10));
  const membersOk = members.length >= 1 && members.every((m) => m.name.trim());
  // chadhava has no packages: the devotee picks offerings, at least one
  const needsPick = kind === "chadhava" && p.packages.length === 0;
  const ready = phoneOk && membersOk && (p.packages.length === 0 || pkg != null) && (!needsPick || picked.size > 0);

  // "Best value": the lowest price per name, when the sizes are known
  const perHead = p.packages.map((x) => {
    const z = pkgSize(x);
    return z.known && z.max > 1 ? Number(x.price) / z.max : null;
  });
  const known = perHead.filter((v): v is number => v != null);
  const bestIdx = p.packages.length >= 3 && known.length >= 2 ? perHead.indexOf(Math.min(...known)) : -1;

  const ev = eventDate(p.startingAt);
  const img = p.image ?? p.images?.[0] ?? null;
  const place = placeOf(p);

  const toggle = (id: number) => {
    haptic(6);
    setPicked((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const choosePkg = (x: Pkg) => {
    haptic(6);
    setPkgId(x.id);
    const max = pkgSize(x).max;
    setMembers((ms) => (ms.length > max ? ms.slice(0, max) : ms));
  };

  async function pay() {
    setErr(null);
    if (!ready) {
      setErr(needsPick && picked.size === 0
        ? "Choose at least one offering to make."
        : "Add the name for the prayer and a 10 digit WhatsApp number.");
      return;
    }
    haptic(10);
    setStep("paying");
    try {
      const token = await authToken();
      if (!token) throw new Error("Please sign in to book.");

      const r = await fetch("/api/devotion/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          kind: apiKind,
          productId: p.id,
          packageId: pkg?.id ?? 0,
          addonIds: [...picked],
          // an unknown gotra is traditionally taken as Kashyap
          sankalp: members.map((m) => ({ name: m.name.trim(), gotra: m.gotra.trim() || "Kashyap" })),
          phone,
          wish: wish.trim() || undefined,
          useWallet,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        const friendly: Record<string, string> = {
          sign_in_required: "Please sign in to book.",
          payment_not_configured: "Payment is being switched on. Please try again shortly.",
          product_not_found: "This event is no longer available.",
          package_not_found: "That package is no longer available. Go back and pick again.",
          devpunya_error: "The temple partner could not take the booking just now. Nothing was charged.",
        };
        throw new Error(friendly[d.error as string] ?? "The booking could not start. Nothing was charged.");
      }

      // the wallet covered the whole sankalp — settled server-side, no gateway
      if (d.paid) {
        setOrderNo(d.orderNo);
        setStep("done");
        bookingDone(p.name, d.amount, { orderNo: d.orderNo, startingAt: p.startingAt, chadhava: kind === "chadhava", wallet: true });
        logEvent("puja_booking", { item: p.name, price: d.amount, kind: apiKind, wallet: true });
        return;
      }

      const ok = await loadRazorpay();
      if (!ok) throw new Error("Payment window could not load. Check your connection.");

      const RZP = (window as unknown as { Razorpay: new (o: unknown) => { open: () => void; on?: (ev: string, f: () => void) => void } }).Razorpay;
      const rzp = new RZP({
        key: d.keyId,
        amount: d.amount * 100,
        currency: d.currency,
        name: "Divasya",
        description: `${p.name}, ${d.orderNo}`,
        order_id: d.rzpOrderId,
        prefill: { name: members[0].name, contact: phone },
        theme: { color: "#8A1C2B" },
        modal: { ondismiss: () => setStep("form") },
        handler: async (res: Record<string, string>) => {
          const v = await fetch("/api/devotion/verify", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(res),
          }).then((x) => x.json()).catch(() => ({ ok: false }));
          if (v.ok) {
            setOrderNo(d.orderNo);
            setStep("done");
            bookingDone(p.name, d.amount, { orderNo: d.orderNo, startingAt: p.startingAt, chadhava: kind === "chadhava" });
            logEvent("puja_booking", { item: p.name, price: d.amount, kind: apiKind });
          } else {
            feel("warning");
            setErr("Payment received. Confirmation is on its way, check My Orders in a minute.");
            setStep("form");
          }
        },
      });
      rzp.on?.("payment.failed", () => feel("error"));
      rzp.open();
    } catch (e) {
      feel("error");
      setErr((e as Error).message);
      setStep("form");
    }
  }

  const pkgLabel = pkg ? pkg.name + (picked.size ? " and offerings" : "") : picked.size ? (picked.size > 1 ? `${picked.size} offerings` : `${picked.size} offering`) : "Choose offerings";

  return (
    <motion.div className={s.bk} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.22 }}>
      {step === "form" && (
        <>
          <div className={cx(s.bkScroll, "no-scrollbar")}>
            <div className={s.hero}>
              {img ? (
                <button type="button" className={s.heroZoom} onClick={() => onZoom?.(p, 0)} aria-label="Enlarge image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt="" />
                </button>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <span className={s.imgArt}><img src={kind === "puja" ? THALI : MARIGOLD} alt="" /></span>
              )}
              <button onClick={onClose} aria-label="Back" className={s.fab}><CaretLeft size={20} weight="bold" /></button>
            </div>

            <div className={s.bkBody}>
              {(ev || p.tithi) && (
                <div className={s.chips}>
                  {ev && <span><CalendarBlank size={14} />{shortDate(ev)}</span>}
                  {p.tithi && <span>{p.tithi}</span>}
                </div>
              )}
              <h1 className={s.bkTitle}>{p.name}</h1>
              {place && <div className={s.place}><MapPin size={14} />{place}</div>}

              {/* the event's pictures in a row; each tap opens it full screen */}
              {eventImages(p).length > 1 && (
                <div className={cx(s.evPics, "no-scrollbar")}>
                  {eventImages(p).map((src, k) => (
                    <button key={src} type="button" onClick={() => onZoom?.(p, k)} aria-label="Enlarge image">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}

              {!detail && <div className={cx(s.skel, "shimmer")} style={{ height: 120 }} />}

              {/* package tiers */}
              {detail && p.packages.length > 0 && (
                <>
                  <h2 className={s.h2}>Choose a package</h2>
                  <div className={s.pkgs}>
                    {p.packages.map((x, i) => {
                      const z = pkgSize(x);
                      const on = pkg?.id === x.id;
                      const sub = x.description?.trim()
                        ? x.description.trim().split(/\n|\. /)[0]
                        : z.known ? (z.max === 1 ? "1 name in the prayer" : `Up to ${z.max} names`) : null;
                      return (
                        <button key={x.id} onClick={() => choosePkg(x)} className={cx(s.pkg, on && s.pkgOn)}>
                          <span className={s.pkgTick}>{on && <Check size={11} weight="bold" />}</span>
                          {i === bestIdx && <u>Best value</u>}
                          <b>{x.name}</b>
                          {sub && <span>{sub}</span>}
                          <em>{money(Number(x.price))}</em>
                          {perHead[i] != null && <small>{money(perHead[i]!)} per person</small>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* add-ons / offerings */}
              {detail && extras.length > 0 && (
                <>
                  <h2 className={s.h2}>
                    {needsPick ? "Choose offerings" : "Add offerings"}
                    {!needsPick && <small>Optional</small>}
                  </h2>
                  <div className={cx(s.adds, "no-scrollbar")}>
                    {extras.map((a) => {
                      const on = picked.has(a.id);
                      return (
                        <button key={a.id} onClick={() => toggle(a.id)} className={cx(s.add, on && s.addOn)}>
                          <span className={s.addArt}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={a.image || addonArt(a.name)} alt="" />
                          </span>
                          <b>{a.name}</b>
                          <em>{on ? <><Check size={13} weight="bold" />Added</> : `+ ${money(Number(a.price))}`}</em>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* sankalp members */}
              <h2 className={s.h2}>Names for the prayer</h2>
              <p className={s.help}>The priest says these names during the {kind === "puja" ? "puja" : "offering"}.</p>
              <div className={s.sk}>
                {members.map((m, i) => (
                  <div key={i} className={s.skCard}>
                    <div className={s.skHead}>
                      <span className={s.skAv}>{(m.name.trim()[0] || "+").toUpperCase()}</span>
                      <b className={s.skWho}>{i === 0 ? "You" : `Member ${i + 1}`}</b>
                      {i > 0 && (
                        <button onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))} aria-label="Remove" className={s.skX}>
                          <Trash size={18} />
                        </button>
                      )}
                    </div>
                    <label className={s.skF}>
                      <span>Full name</span>
                      <input value={m.name} placeholder="As it should be spoken"
                        onChange={(e) => setMembers((ms) => ms.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    </label>
                    <label className={s.skF}>
                      <span>Gotra</span>
                      <input value={m.gotra} placeholder="e.g. Bharadwaj"
                        onChange={(e) => setMembers((ms) => ms.map((x, j) => (j === i ? { ...x, gotra: e.target.value } : x)))} />
                      <button type="button" className={s.skDk}
                        onClick={() => setMembers((ms) => ms.map((x, j) => (j === i ? { ...x, gotra: "Kashyap" } : x)))}>
                        Don&apos;t know
                      </button>
                    </label>
                  </div>
                ))}
              </div>
              {members.length < maxMembers && (
                <button className={s.skAdd}
                  onClick={() => { haptic(6); setMembers((ms) => [...ms, { name: "", gotra: "" }]); }}>
                  <UserPlus size={19} />Add family member<em>{members.length} of {maxMembers}</em>
                </button>
              )}

              {/* whatsapp + wish */}
              <h2 className={s.h2}>WhatsApp number</h2>
              <p className={s.help}>Confirmation and the {kind === "puja" ? "puja" : "offering"} video arrive here.</p>
              <div className={s.group}>
                <div className={s.row}>
                  <span className={s.cc}>+91</span>
                  <input value={phone} inputMode="numeric" placeholder="10 digit number" onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div className={s.group}>
                <div className={s.row}>
                  <input value={wish} placeholder="Your wish for the prayer (optional)" onChange={(e) => setWish(e.target.value)} />
                </div>
              </div>

              {/* wallet — a real ledger debit, offered only when there is balance */}
              {walletBal > 0 && (
                <button data-feel="select" onClick={() => { setUseWallet((v) => !v); feel("toggle"); }} className={s.wallet}>
                  <span className={cx(s.check, useWallet && s.checkOn)}>{useWallet && <Check size={12} weight="bold" />}</span>
                  <span>Use Divasya Wallet<small>{money(walletBal)} available</small></span>
                </button>
              )}

              <h2 className={s.h2}>What happens next</h2>
              <div className={s.nx}>
                <div className={s.nxStep}><span className={cx(s.nxIc, s.nxO)}><CalendarCheck size={26} weight="duotone" /></span><b>You book</b></div>
                <div className={s.nxStep}>
                  <span className={cx(s.nxIc, s.nxR)}><HandsPraying size={26} weight="duotone" /></span>
                  <b>{kind === "puja" ? "Puja" : "Offering"}{ev ? ` on ${ev.day} ${ev.month}` : " at the temple"}</b>
                </div>
                <div className={s.nxStep}><span className={cx(s.nxIc, s.nxG)}><img src="/brand/whatsapp.svg" alt="" aria-hidden width={28} height={28} style={{ flex: "none" }} /></span><b>Video sent</b></div>
              </div>
            </div>
          </div>

          <div className={s.bar}>
            {err && <div className={s.err}>{err}</div>}
            <div className={s.barRow}>
              <div className={s.total}><b>{money(payable)}</b><span>{pkgLabel}</span></div>
              <button onClick={pay} disabled={!detail} className={s.buy}>
                {kind === "puja" ? "Book" : "Offer"} for {money(payable)}
              </button>
            </div>
          </div>
        </>
      )}

      {step === "paying" && (
        <div className={s.center}>
          <div className={s.spin} />
          <h2>Placing your prayer</h2>
          <p>Opening secure payment of {money(payable)}</p>
        </div>
      )}

      {step === "done" && (
        <div className={s.center}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <motion.img initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            src="/spot/puja-booked.webp" alt="" className={s.doneImg} />
          <h2>Booking confirmed</h2>
          <p>
            {p.name} will be performed in the name of <b>{members[0].name}</b>
            {members.length > 1 ? ` and ${members.length - 1} more` : ""}{p.mandir ? ` at ${p.mandir}` : ""}.
          </p>
          <span className={s.doneNote}><VideoCamera size={15} />Confirmation and video arrive on WhatsApp</span>
          <p>Booking number {orderNo}</p>
          <button onClick={onDone} className={s.doneBtn}>Track in My Orders</button>
          <button onClick={onClose} className={s.doneGhost}>Done</button>
        </div>
      )}
    </motion.div>
  );
}

/* ---------------- Temple directory + Live Darshan ---------------- */
// The directory is served by /api/darshan with proof attached: a temple shows
// Live only when the server verified its stream minutes ago, and the player
// embeds the exact live video id — never the flaky channel alias. Lists use
// thumbnails, not live iframes; only the player runs one. (Live Darshan is not
// offered on iOS at all: IOS_HIDDEN in nav-map, enforced by app-shell.)

type DarshanTemple = {
  id: string; name: string; deity: string | null; deityGroup: string;
  location: string | null; timing: string | null; about: string | null; tint: string;
  story?: string[]; facts?: [string, string][];
  images?: { url: string; credit?: string; license?: string; source?: string }[];
  live: { videoId: string; embeddable: boolean; watchUrl: string; label: string } | null;
};

const DARSHAN_TABS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live now" },
  { id: "shiva", label: "Shiva" },
  { id: "vishnu", label: "Krishna and Vishnu" },
  { id: "devi", label: "Devi" },
  { id: "ganga", label: "Ganga Aarti" },
];

const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

// Real temple photos (cropped from the Divasya Temple Collection).
const TEMPLE_PHOTOS: Record<string, string> = {
  somnath: "/temples/somnath.jpg", jagannath: "/temples/jagannath.jpg",
  vaishno: "/temples/vaishno.jpg", kedarnath: "/temples/kedarnath.jpg",
  mahakal: "/temples/mahakal.jpg", badrinath: "/temples/badrinath.jpg",
  rameshwaram: "/temples/rameshwaram.jpg", kashi: "/temples/kashi.jpg",
  tirupati: "/temples/tirupati.jpg", dwarka: "/temples/dwarka.jpg",
  ayodhya: "/temples/ayodhya.jpg", siddhi: "/temples/siddhi.jpg",
};

// Clean line-art temple artifacts (transparent) — the temple's own emblem,
// shown in the aarti list and when a stream is not open.
const TEMPLE_ART: Record<string, string> = {
  siddhi: "/temples/siddhi-art.webp", vaishno: "/temples/vaishno-art.webp",
  somnath: "/temples/somnath-art.webp", jagannath: "/temples/jagannath-art.webp",
  kedarnath: "/temples/kedarnath-art.webp", badrinath: "/temples/badrinath-art.webp",
  rameshwaram: "/temples/rameshwaram-art.webp", dwarka: "/temples/dwarka-art.webp",
  ayodhya: "/temples/ayodhya-art.webp", khatushyam: "/temples/khatushyam-art.webp",
  haridwar: "/temples/haridwar-art.webp",
};

// A built-in directory shown when /api/darshan can't be reached. No live
// streams — just the temples with their art and aarti timings.
const FALLBACK_TEMPLES: DarshanTemple[] = [
  ["somnath", "Somnath", "Lord Shiva", "shiva", "Prabhas Patan, Gujarat", "Aarti 7:00 AM", "#5E7C93"],
  ["jagannath", "Jagannath", "Lord Jagannath", "vishnu", "Puri, Odisha", "Mangala Aarti 5:00 AM", "#B07A4E"],
  ["vaishno", "Vaishno Devi", "Maa Vaishnavi", "devi", "Katra, Jammu and Kashmir", "Aarti 6:00 AM and 7:00 PM", "#A45E6B"],
  ["kedarnath", "Kedarnath", "Lord Shiva", "shiva", "Rudraprayag, Uttarakhand", "Aarti 4:00 AM", "#7D8FA4"],
  ["mahakal", "Mahakaleshwar", "Lord Shiva", "shiva", "Ujjain, Madhya Pradesh", "Bhasma Aarti 4:00 AM", "#B07A4E"],
  ["badrinath", "Badrinath", "Lord Vishnu", "vishnu", "Chamoli, Uttarakhand", "Aarti 4:30 PM", "#9C8544"],
  ["rameshwaram", "Rameshwaram", "Lord Shiva", "shiva", "Rameswaram, Tamil Nadu", "Aarti 5:00 AM", "#8A7C6E"],
  ["kashi", "Kashi Vishwanath", "Lord Shiva", "shiva", "Varanasi, Uttar Pradesh", "Mangala Aarti 3:00 AM", "#7D728F"],
  ["tirupati", "Tirupati Balaji", "Lord Venkateswara", "vishnu", "Tirumala, Andhra Pradesh", "Suprabhatam 3:00 AM", "#9C8544"],
  ["dwarka", "Dwarkadhish", "Lord Krishna", "vishnu", "Dwarka, Gujarat", "Mangala Aarti 6:30 AM", "#5E7C93"],
  ["ayodhya", "Ram Mandir", "Lord Ram", "vishnu", "Ayodhya, Uttar Pradesh", "Aarti 6:30 AM", "#CF924A"],
  ["siddhi", "Siddhivinayak", "Lord Ganesha", "other", "Mumbai, Maharashtra", "Kakad Aarti 5:30 AM", "#CF924A"],
].map(([id, name, deity, deityGroup, location, timing, tint]) => ({
  id, name, deity, deityGroup, location, timing, about: null, tint, live: null,
}));

// State short forms spelled out — a devotee should never have to decode "GJ".
const STATES: Record<string, string> = {
  UP: "Uttar Pradesh", MP: "Madhya Pradesh", AP: "Andhra Pradesh", TN: "Tamil Nadu", GJ: "Gujarat",
  OD: "Odisha", OR: "Odisha", UK: "Uttarakhand", UT: "Uttarakhand", MH: "Maharashtra", RJ: "Rajasthan",
  "J&K": "Jammu and Kashmir", JK: "Jammu and Kashmir", HP: "Himachal Pradesh", KA: "Karnataka", KL: "Kerala",
  WB: "West Bengal", BR: "Bihar", JH: "Jharkhand", PB: "Punjab", HR: "Haryana", AS: "Assam", TG: "Telangana",
  TS: "Telangana", DL: "Delhi", GA: "Goa", CG: "Chhattisgarh", CT: "Chhattisgarh",
};
function fullPlace(loc: string | null): string {
  if (!loc) return "";
  return loc.split(",").map((x) => x.trim()).map((x) => STATES[x] ?? x).join(", ").replace(/\s*&\s*/g, " and ");
}
const cityOf = (loc: string | null) => (loc ? loc.split(",")[0].trim() : "");

/** "Mangala Aarti 5:00 AM" → { name: "Mangala Aarti", time: "5:00 AM", all: "5:00 AM" } */
function splitTiming(timing: string | null): { name: string; time: string; all: string } | null {
  if (!timing) return null;
  const t = timing.replace(/\s*&\s*/g, " and ").replace(/\s*·\s*/g, ", ").trim();
  const m = t.match(/\d{1,2}(:\d{2})?\s?(AM|PM|am|pm)/);
  if (!m || m.index == null) return { name: t, time: "", all: "" };
  const name = t.slice(0, m.index).replace(/[,:\s]+$/, "").trim() || "Aarti";
  return { name, time: m[0], all: t.slice(m.index).trim() };
}

function LiveBadge({ className }: { className?: string }) {
  return <span className={cx(s.live, className)}><i />Live</span>;
}

/** The temple's own picture for lists: line art, else a photo, else a tinted tile. */
function TempleMark({ t }: { t: DarshanTemple }) {
  if (TEMPLE_ART[t.id]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img loading="lazy" src={TEMPLE_ART[t.id]} alt="" className={s.ldArt} />;
  }
  if (TEMPLE_PHOTOS[t.id]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img loading="lazy" src={TEMPLE_PHOTOS[t.id]} alt="" className={s.ldPh} />;
  }
  return <span className={s.ldTile} style={{ background: `${t.tint}22` }}><Bank size={24} /></span>;
}

export function TempleScreen() {
  const { back, go, haptic } = useApp();
  const [dir, setDir] = useState<DarshanTemple[] | null>(null);
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [tab, setTab] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  // a temple photo, enlarged
  const [zoom, setZoom] = useState<Zoom | null>(null);

  const load = useCallback(async (fresh = false) => {
    try {
      const r = await fetch(`/api/darshan${fresh ? "?fresh=1" : ""}`);
      if (!r.ok) throw new Error();
      const d = (await r.json()) as { temples: DarshanTemple[] };
      setDir(d.temples.length ? d.temples : FALLBACK_TEMPLES);
    } catch {
      // Never strand the screen — show the built-in directory (keep live data
      // if we already had some from an earlier successful load).
      setDir((prev) => (prev && prev.length ? prev : FALLBACK_TEMPLES));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // While a player is open, re-prove every minute. If the stream drops, the
  // banner above the title offers the next live temple — the auto-switch.
  useEffect(() => {
    if (!openId) return;
    const t = setInterval(() => load(), 60000);
    return () => clearInterval(t);
  }, [openId, load]);

  const openTemple = (id: string) => { setOpenId(id); setStoryOpen(false); };
  const open = openId ? (dir ?? []).find((x) => x.id === openId) ?? null : null;

  /* ---------------- player ---------------- */
  if (open) {
    const alsoLive = (dir ?? []).filter((x) => x.live && x.id !== open.id);
    const suggestion = !open.live ? alsoLive[0] : null;
    const tm = splitTiming(open.timing);
    const story = open.story ?? [];
    const facts = open.facts ?? [];
    const images = open.images ?? [];
    const off = !open.live;
    const ytOnly = open.live && !open.live.embeddable;
    const deityPlace = [open.deity, fullPlace(open.location)].filter(Boolean).join(", ");
    return (
      <div className={s.ld}>
        <div className={cx(s.videoWrap, off && s.videoWrapOff)}>
          <div className={cx(s.video, off && s.videoOff)}>
            {open.live && open.live.embeddable && (
              <>
                <iframe
                  src={`https://www.youtube.com/embed/${open.live.videoId}?autoplay=1&mute=1&playsinline=1&rel=0`}
                  title={`${open.name} live darshan`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
                <LiveBadge className={s.videoLiveTop} />
              </>
            )}
            {ytOnly && open.live && (
              // the temple streams, but blocks in-app playback — hand off honestly
              <>
                {TEMPLE_PHOTOS[open.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={TEMPLE_PHOTOS[open.id]} alt="" className={s.ytImg} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb(open.live.videoId)} alt="" className={s.ytImg} />
                )}
                <LiveBadge className={s.videoLive} />
                <a href={open.live.watchUrl} target="_blank" rel="noreferrer" className={s.yt}>
                  <YoutubeLogo size={22} weight="fill" />Watch live on YouTube
                </a>
                <p className={s.ytNote}>This temple streams on YouTube only</p>
              </>
            )}
            {off && (
              <div className={s.off}>
                {TEMPLE_ART[open.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={TEMPLE_ART[open.id]} alt="" />
                ) : TEMPLE_PHOTOS[open.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={TEMPLE_PHOTOS[open.id]} alt="" className={s.offPh} />
                ) : (
                  <Bank size={56} />
                )}
                <p>
                  <b>Not streaming right now</b>
                  {tm && tm.time && <small>{tm.name} at {tm.all}</small>}
                </p>
              </div>
            )}
          </div>
        </div>
        <button onClick={() => setOpenId(null)} aria-label="Back" className={cx(s.back, off && s.backLight)}>
          <CaretLeft size={20} weight="bold" />
        </button>

        <div className={cx(s.pbody, "no-scrollbar")}>
          {/* stream dropped or never on — offer the next live darshan */}
          {suggestion && (
            <button onClick={() => { haptic(8); openTemple(suggestion.id); }} className={s.switch}>
              <LiveBadge className={s.liveStatic} />
              <span><b>{suggestion.name}</b> is live now</span>
              <em>Watch</em>
            </button>
          )}

          <h1>{open.name}</h1>
          {deityPlace && <p className={s.sub}>{deityPlace}</p>}

          {tm && tm.time && (
            <div className={s.times}><span><small>{tm.name}</small><b>{tm.all}</b></span></div>
          )}
          {tm && !tm.time && <p className={s.about}>{tm.name}</p>}

          {story.length > 0 ? (
            <>
              <h3 className={s.ldH}>The story</h3>
              <div className={s.story}>
                {(storyOpen ? story : story.slice(0, 2)).map((para, i) => <p key={i}>{para}</p>)}
              </div>
              {story.length > 2 && (
                <button onClick={() => setStoryOpen((v) => !v)} className={cx(s.read, storyOpen && s.readOpen)}>
                  {storyOpen ? "Show less" : "Read the full story"}<CaretDown size={14} weight="bold" />
                </button>
              )}
            </>
          ) : open.about ? (
            <p className={s.about}>{open.about}</p>
          ) : null}

          {facts.length > 0 && (
            <>
              <h3 className={s.ldH}>Good to know</h3>
              <div className={s.facts}>
                {facts.map(([k, v], i) => <div key={i}><span>{k}</span><b>{v}</b></div>)}
              </div>
            </>
          )}

          {/* photos: real ones with credit, else five frames waiting for them */}
          <h3 className={s.ldH}>Photos</h3>
          <div className={cx(s.photos, "no-scrollbar")}>
            {images.length > 0
              ? images.map((im, i) => (
                  <figure
                    key={i}
                    className={s.zoomable}
                    role="button"
                    tabIndex={0}
                    aria-label="Enlarge image"
                    onClick={() => { haptic(6); setZoom({ images: images.map((x) => x.url), index: i, alt: open.name }); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setZoom({ images: images.map((x) => x.url), index: i, alt: open.name }); }
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={im.url} alt="" loading="lazy" />
                    {im.credit && <figcaption>{im.credit}</figcaption>}
                  </figure>
                ))
              : Array.from({ length: 5 }, (_, i) => (
                  <figure key={i} className={s.empty}><ImageSquare size={34} /></figure>
                ))}
          </div>

          {/* other proven-live darshans, one tap away */}
          {alsoLive.length > 0 && (
            <>
              <h3 className={s.ldH}>Also live now</h3>
              <div className={cx(s.rail, "no-scrollbar")}>
                {alsoLive.slice(0, 4).map((t) => (
                  <button key={t.id} onClick={() => { haptic(6); openTemple(t.id); }} className={cx(s.ldCard, s.ldCardSm)}>
                    <span className={s.thumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img loading="lazy" src={thumb(t.live!.videoId)} alt="" />
                      <LiveBadge />
                    </span>
                    <b>{t.name}</b>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className={s.ldActs}>
            <button onClick={() => go("puja")} className={s.ldBook}>Book a puja or chadhava</button>
            <button onClick={() => { conch(); haptic([14, 40, 14]); }} className={s.ldConch}>Blow the conch</button>
          </div>
        </div>

        <AnimatePresence>
          {zoom && <ImageLightbox images={zoom.images} index={zoom.index} alt={zoom.alt} onClose={() => setZoom(null)} />}
        </AnimatePresence>
      </div>
    );
  }

  /* ---------------- directory ---------------- */
  const needle = q.trim().toLowerCase();
  const list = (dir ?? []).filter((t) => {
    if (tab === "live" && !t.live) return false;
    if (tab !== "all" && tab !== "live" && t.deityGroup !== tab) return false;
    if (needle) {
      const hay = `${t.name} ${t.deity ?? ""} ${fullPlace(t.location)}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  const liveList = list.filter((t) => t.live);
  const restList = list.filter((t) => !t.live);

  return (
    <div className={s.ld}>
      <div className={s.ldHead}>
        <button onClick={back} aria-label="Back" className={s.ldIc}><CaretLeft size={20} weight="bold" /></button>
        <b>Live Darshan</b>
        <button
          onClick={() => { haptic(6); if (searchOpen) setQ(""); setSearchOpen(!searchOpen); }}
          aria-label="Search" className={s.ldIc}
        >
          <MagnifyingGlass size={20} weight="bold" />
        </button>
      </div>

      {searchOpen && (
        <div className={s.ldSearch}>
          <MagnifyingGlass size={17} weight="bold" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a temple or city" />
          {q && <button onClick={() => setQ("")} aria-label="Clear"><X size={15} weight="bold" /></button>}
        </div>
      )}

      {/* filters: words, a black underline under the chosen one */}
      <div className={cx(s.ldTabs, "no-scrollbar")}>
        {DARSHAN_TABS.map((t) => (
          <button key={t.id} data-feel="select" onClick={() => setTab(t.id)} className={cx(tab === t.id && s.ldTabOn)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className={cx(s.ldScroll, "no-scrollbar")}>
        {dir === null && [0, 1, 2].map((i) => <div key={i} className={cx(s.ldSkel, "shimmer")} />)}

        {dir && list.length === 0 && (
          <p className={s.ldEmpty}>
            {tab === "live" ? "No temple is streaming at this moment. Aarti hours bring them back." : "Nothing matches. Try another name."}
          </p>
        )}

        {/* proven live right now — thumbnails, not iframes */}
        {liveList.length > 0 && (
          <>
            <h3 className={s.ldH}>Live now</h3>
            <div className={cx(s.rail, "no-scrollbar")}>
              {liveList.map((t) => (
                <button key={t.id} onClick={() => { haptic(8); openTemple(t.id); }} className={s.ldCard}>
                  <span className={s.thumb} style={{ background: `${t.tint}33` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" src={thumb(t.live!.videoId)} alt="" />
                    <LiveBadge />
                    {!t.live!.embeddable && <em>On YouTube</em>}
                  </span>
                  <b>{t.name}</b>
                  {t.location && <small>{cityOf(t.location)}</small>}
                </button>
              ))}
            </div>
          </>
        )}

        {/* the rest of the directory, with honest aarti times */}
        {restList.length > 0 && (
          <>
            <h3 className={s.ldH}>Aarti times</h3>
            <div className={s.rows}>
              {restList.map((t) => {
                const tm = splitTiming(t.timing);
                return (
                  <button key={t.id} onClick={() => { haptic(6); openTemple(t.id); }} className={s.ldRow}>
                    <TempleMark t={t} />
                    <span className={s.ldRowTxt}>
                      <b>{t.name}</b>
                      {t.location && <small>{cityOf(t.location)}</small>}
                    </span>
                    {tm && tm.time && (
                      <span className={s.ldTime}><b>{tm.time}</b><small>{tm.name}</small></span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
