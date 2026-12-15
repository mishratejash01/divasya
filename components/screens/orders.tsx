"use client";

import { useEffect, useState } from "react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { AcHead, authToken } from "../account/shared";
import { supabaseBrowser } from "@/lib/supabase";
import { money } from "@/lib/shop";
import s from "../account/account.module.css";

type OrderRow = {
  id: string; order_no: string; status: string; payment_status: string;
  total: number; created_at: string;
  order_items: { name: string; qty: number; total: number; image: string | null }[];
};

type BookingRow = {
  id: string; kind: string; orderNo: string; product: string; packageName: string | null;
  amount: number; paymentStatus: string; ritualStatus: string | null;
  startingAt: string | null; mandir: string | null; image: string | null; createdAt: string;
};

type Tone = "ok" | "go" | "bad";
/** What the card says, its colour, and where it stands on its tracker (-1: no tracker). */
type Standing = { label: string; tone: Tone; step: number; retry?: boolean };

const PUJA_STEPS = ["Booked", "Sankalp", "Timing", "Puja", "Video"];
const STORE_STEPS = ["Confirmed", "Packed", "On its way", "Delivered"];

// The ritual's journey on DevPunya's side, in the devotee's words, and the
// step of the tracker it has reached.
const RITUAL: Record<string, [string, number]> = {
  pending: ["Sankalp received", 1],
  timing_shared: ["Timing shared", 2],
  started: ["Puja started", 3],
  conducted: ["Puja done", 4],
  delivered: ["Video delivered", 5],
};

function bookingStanding(b: BookingRow): Standing {
  if (b.paymentStatus === "failed") return { label: "Payment failed", tone: "bad", step: -1, retry: true };
  if (b.paymentStatus === "refunded") return { label: "Refunded", tone: "bad", step: -1 };
  if (b.paymentStatus === "created") return { label: "Awaiting payment", tone: "go", step: 0 };
  const r = RITUAL[b.ritualStatus ?? ""];
  if (!r) return { label: "Confirmed", tone: "go", step: 1 };
  return { label: r[0], tone: r[1] >= PUJA_STEPS.length ? "ok" : "go", step: r[1] };
}

function orderStanding(o: OrderRow): Standing {
  if (o.payment_status === "failed") return { label: "Payment failed", tone: "bad", step: -1, retry: true };
  switch (o.status) {
    case "paid": return { label: "Confirmed", tone: "go", step: 0 };
    case "packed": return { label: "Packed", tone: "go", step: 1 };
    case "shipped": return { label: "On its way", tone: "go", step: 2 };
    case "delivered": return { label: "Delivered", tone: "ok", step: STORE_STEPS.length };
    case "cancelled": return { label: "Cancelled", tone: "bad", step: -1 };
    case "refunded": return { label: "Refunded", tone: "bad", step: -1 };
    default: return { label: "Awaiting payment", tone: "go", step: -1 };
  }
}

// "Sunday, 20 December"
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

function Track({ steps, at }: { steps: string[]; at: number }) {
  return (
    <div className={s.track}>
      {steps.map((label, k) => (
        <span key={label} className={cx(s.step, k < at && s.done, k === at && s.now)}>
          <i />
          <em>{label}</em>
        </span>
      ))}
    </div>
  );
}

function Status({ st }: { st: Standing }) {
  return <p className={cx(s.st, s[st.tone])}><i />{st.label}</p>;
}

export function OrdersScreen() {
  const { back, go, haptic } = useApp();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [bookings, setBookings] = useState<BookingRow[] | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const sb = supabaseBrowser();
        const { data: auth } = await sb.auth.getUser();
        if (!auth.user) { setOrders([]); return; }
        const { data } = await sb
          .from("orders")
          .select("id,order_no,status,payment_status,total,created_at,order_items(name,qty,total,image)")
          .eq("user_id", auth.user.id)
          .order("created_at", { ascending: false })
          .limit(30);
        setOrders((data ?? []) as unknown as OrderRow[]);
      } catch {
        setOrders([]);
      }
    })();
  }, []);

  // Devotion bookings go through the refresh route, which also retries any
  // paid-signal DevPunya missed and pulls the ritual's live status down.
  useEffect(() => {
    (async () => {
      try {
        const token = await authToken();
        if (!token) { setBookings([]); return; }
        const r = await fetch("/api/devotion/refresh", {
          method: "POST", headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) throw new Error();
        const d = (await r.json()) as { bookings: BookingRow[] };
        setBookings(d.bookings ?? []);
      } catch {
        // fall back to reading our own table so the list still shows
        try {
          const sb = supabaseBrowser();
          const { data: auth } = await sb.auth.getUser();
          if (!auth.user) { setBookings([]); return; }
          const { data } = await sb
            .from("devpunya_bookings")
            .select("id,kind,order_no,product_name,package_name,amount,payment_status,ritual_status,starting_at,mandir_name,image,created_at")
            .eq("user_id", auth.user.id)
            .order("created_at", { ascending: false })
            .limit(30);
          setBookings(((data ?? []) as unknown as Record<string, unknown>[]).map((b) => ({
            id: b.id as string, kind: b.kind as string, orderNo: b.order_no as string,
            product: b.product_name as string, packageName: (b.package_name as string) ?? null,
            amount: Number(b.amount), paymentStatus: b.payment_status as string,
            ritualStatus: (b.ritual_status as string) ?? null,
            startingAt: (b.starting_at as string) ?? null,
            mandir: (b.mandir_name as string) ?? null, image: (b.image as string) ?? null,
            createdAt: b.created_at as string,
          })));
        } catch { setBookings([]); }
      }
    })();
  }, []);

  const loading = orders === null && bookings === null;
  const empty = orders?.length === 0 && bookings?.length === 0;

  return (
    <div className={s.screen}>
      <AcHead title="My Orders" onBack={back} />
      <div className={s.scroll}>
        {loading && <p className={s.loading}>Loading your orders</p>}

        {empty && (
          <div className={s.empty}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/spot/orders.webp" alt="" />
            <b>No orders yet</b>
            <button className={s.cta} onClick={() => { haptic(6); go("shop"); }}>Visit the store</button>
          </div>
        )}

        {/* pujas and offerings: a ritual's journey, not a parcel's */}
        {bookings && bookings.length > 0 && (
          <>
            <h3 className={s.h}>Pujas and offerings</h3>
            {bookings.map((b) => {
              const st = bookingStanding(b);
              const chadhava = b.kind === "chadhava";
              const waiting = b.paymentStatus === "paid" && (b.ritualStatus ?? "") !== "delivered";
              return (
                <div key={b.id} className={s.order}>
                  <div className={s.otop}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={s.oimg} src={b.image || (chadhava ? "/mandir/flowers/marigold.webp" : "/home/tools/online-puja.webp")} alt="" />
                    <span className={s.otext}>
                      <b>{b.product}</b>
                      {b.packageName && <small>{b.packageName}</small>}
                      {b.mandir && <small>{b.mandir}</small>}
                      <small>{longDate(b.startingAt ?? b.createdAt)}</small>
                      <small>Order {b.orderNo}</small>
                    </span>
                    <strong className={s.oamt}>{money(b.amount)}</strong>
                  </div>
                  <Status st={st} />
                  {st.step >= 0 && <Track steps={PUJA_STEPS} at={st.step} />}
                  {st.retry && (
                    <button className={s.retry} onClick={() => { haptic(8); go("puja", chadhava ? { tab: "chadhava" } : undefined); }}>
                      Try paying again
                    </button>
                  )}
                  {waiting && (
                    <p className={s.note}><img src="/brand/whatsapp.svg" alt="" aria-hidden width={18} height={18} style={{ flex: "none" }} />Updates and the puja video arrive on WhatsApp.</p>
                  )}
                </div>
              );
            })}
          </>
        )}

        {orders && orders.length > 0 && (
          <>
            <h3 className={s.h}>From the store</h3>
            {orders.map((o) => {
              const st = orderStanding(o);
              const items = o.order_items ?? [];
              const count = items.reduce((n, it) => n + (it.qty || 1), 0);
              const first = items[0];
              return (
                <div key={o.id} className={s.order}>
                  <div className={s.otop}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={s.oimg} src={first?.image || "/spot/orders.webp"} alt="" />
                    <span className={s.otext}>
                      <b>{first ? (items.length > 1 ? `${first.name} and ${items.length - 1} more` : first.name) : `Order ${o.order_no}`}</b>
                      <small>{count === 1 ? "1 item" : `${count} items`}</small>
                      <small>{longDate(o.created_at)}</small>
                      <small>Order {o.order_no}</small>
                    </span>
                    <strong className={s.oamt}>{money(o.total)}</strong>
                  </div>
                  {items.length > 1 && (
                    <div className={s.items}>
                      {items.map((it, i) => (
                        <div key={i}><span>{it.name}, {it.qty} {it.qty === 1 ? "piece" : "pieces"}</span><span>{money(it.total)}</span></div>
                      ))}
                    </div>
                  )}
                  <Status st={st} />
                  {st.step >= 0 && <Track steps={STORE_STEPS} at={st.step} />}
                  {st.retry && (
                    <button className={s.retry} onClick={() => { haptic(8); go("cart"); }}>Try paying again</button>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
