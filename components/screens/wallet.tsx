"use client";

// The real Divasya Wallet. Everything on this screen is read from the
// wallet ledger: balance is the sum of entries, history IS the entries, and
// money only enters through a verified Razorpay payment. Closed loop: the
// balance spends inside Divasya (store and puja checkout) and is not
// withdrawable.

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { isIosApp } from "@/lib/platform";
import { cx } from "../ui";
import { AcHead, authToken, useToast } from "../account/shared";
import s from "../account/account.module.css";
import { feel, showPaymentSuccess } from "@/lib/feel";

type Entry = {
  id: string; amount: number; kind: string; note: string | null;
  order_no: string | null; created_at: string;
};

const KIND_LABEL: Record<string, string> = {
  topup: "Added money",
  spend: "Paid from wallet",
  release: "Returned to wallet",
  refund: "Refund",
  adjust: "Adjustment",
  reward: "From your Punya",
};

const TOPUP_CHIPS = [251, 500, 1000, 2100];

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const el = document.createElement("script");
    el.src = "https://checkout.razorpay.com/v1/checkout.js";
    el.onload = () => resolve(true);
    el.onerror = () => resolve(false);
    document.body.appendChild(el);
  });
}

// "15 December 2026"
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export function WalletScreen() {
  // read straight through, not via useIsIosApp(): the hook reports false on
  // the first render, which showed iPhone-hidden rows for a moment. Safe here
  // because screens render only on the client (see app-shell Screen()).
  const iosApp = isIosApp();
  const { back, haptic, profile } = useApp();
  const toast = useToast();
  const [balance, setBalance] = useState<number | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [chip, setChip] = useState<number | null>(500);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inr = (n: number) => n.toLocaleString("en-IN");

  const refresh = useCallback(async () => {
    try {
      const token = await authToken();
      if (!token) { setBalance(0); setEntries([]); return; }
      const r = await fetch("/api/wallet/summary", { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error();
      const d = (await r.json()) as { balance: number; entries: Entry[] };
      setBalance(d.balance); setEntries(d.entries ?? []);
    } catch {
      setErr("The wallet could not load. Go back and try again.");
      setBalance((b) => b ?? 0);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const typed = Math.round(Number(custom));
  const amount = custom ? typed : chip ?? 0;
  const amountOk = Number.isFinite(amount) && amount >= 50 && amount <= 50000;

  async function addMoney() {
    setErr(null);
    if (!amountOk) { setErr("Enter an amount between ₹50 and ₹50,000."); return; }
    haptic(10);
    setBusy(true);
    try {
      const token = await authToken();
      if (!token) throw new Error("Please sign in first.");
      const r = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error === "payment_not_configured"
        ? "Payment is being switched on. Try again shortly."
        : "The top-up could not start. Nothing was charged.");

      const ok = await loadRazorpay();
      if (!ok) throw new Error("Payment window could not load. Check your connection.");
      const RZP = (window as unknown as { Razorpay: new (o: unknown) => { open: () => void; on?: (ev: string, f: () => void) => void } }).Razorpay;
      const added = amount;
      const rzp = new RZP({
        key: d.keyId,
        amount: d.amount * 100,
        currency: d.currency,
        name: "Divasya",
        description: `Wallet top-up, ${d.orderNo}`,
        order_id: d.rzpOrderId,
        prefill: { name: profile?.name ?? "" },
        theme: { color: "#5B2EA6" },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (res: Record<string, string>) => {
          const v = await fetch("/api/wallet/verify", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(res),
          }).then((x) => x.json()).catch(() => ({ ok: false }));
          if (v.ok) {
            setCustom("");
            showPaymentSuccess({ amount: added, title: "Added to your wallet" });
          } else { feel("warning"); setErr("Payment received; the credit is on its way. Check again in a minute."); }
          setBusy(false);
          refresh();
        },
      });
      rzp.on?.("payment.failed", () => feel("error"));
      rzp.open();
    } catch (e) {
      feel("error");
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className={s.screen}>
      <AcHead title="Wallet" onBack={back} />
      <div className={s.scroll}>
        {/* balance: always the ledger's sum, fetched from the server */}
        <div className={s.bal}>
          <small>Balance</small>
          <b>{balance === null ? "\u00A0" : `₹${inr(balance)}`}</b>
          <span>Use it for pujas, offerings and the store.</span>
        </div>

        {/* add money: a real Razorpay payment, credited only when captured.
            Hidden in the iOS app (App Store payment rules); balance and
            history remain, so money added elsewhere is never invisible. */}
        {!iosApp && (
          <>
            <h3 className={s.h}>Add money</h3>
            <div className={s.amts}>
              {TOPUP_CHIPS.map((v) => (
                <button
                  key={v}
                  className={cx(!custom && chip === v && s.on)}
                  aria-pressed={!custom && chip === v}
                  onClick={() => { setChip(v); setCustom(""); setErr(null); }}
                >
                  ₹{inr(v)}
                </button>
              ))}
            </div>
            <label className={s.f}>
              <span>Or enter an amount</span>
              <input
                inputMode="numeric"
                value={custom}
                placeholder="₹50 to ₹50,000"
                onChange={(e) => { setCustom(e.target.value.replace(/\D/g, "")); setErr(null); }}
              />
            </label>
            <button className={s.cta} onClick={addMoney} disabled={busy || !amountOk}>
              {busy ? "Opening payment" : amountOk ? `Add ₹${inr(amount)}` : "Add money"}
            </button>
          </>
        )}
        {err && <p className={s.err}>{err}</p>}

        {/* history: the ledger itself, newest first */}
        <h3 className={s.h}>History</h3>
        <div className={s.ledger}>
          {entries.length === 0 && balance !== null && (
            <p className={s.ledgerEmpty}>Every top-up, payment and return will show here.</p>
          )}
          {entries.map((t) => {
            const credit = t.amount > 0;
            const io = credit ? s.in : s.outx;
            return (
              <div key={t.id} className={s.l}>
                <span className={cx(s.lic, io)}>
                  {credit ? <ArrowDownLeft size={16} weight="bold" /> : <ArrowUpRight size={16} weight="bold" />}
                </span>
                <span className={s.lt}>
                  <b>{KIND_LABEL[t.kind] ?? "Wallet"}</b>
                  <small>{[t.note, day(t.created_at), t.order_no ? `order ${t.order_no}` : null].filter(Boolean).join(", ")}</small>
                </span>
                <strong className={cx(s.lamt, io)}>{credit ? "+" : "−"}₹{inr(Math.abs(t.amount))}</strong>
              </div>
            );
          })}
        </div>

        <p className={s.fine}>
          Your Divasya Wallet balance can be used only within the Divasya app and cannot be withdrawn or
          transferred. Failed purchases return their wallet part automatically.
        </p>
      </div>
      {toast.node}
    </div>
  );
}
