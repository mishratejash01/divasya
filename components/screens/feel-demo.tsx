"use client";

import { CaretLeft } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import {
  feel, showAartiComplete, showBirthday, showDailyVisit, showFestivalToday, showGitaChapter, showJourneyComplete,
  showJourneyDay, showKidsStory, showKundliReady, showMalaComplete, showPaymentSuccess, showPujaBooked, showPunya,
  showPunyaMilestone, showPunyaSpent, showPunyaWon, showStreakMilestone, showWalletPayment, showWalletTopUp,
} from "@/lib/feel";
import type { FeelEvent } from "@/lib/feel-core";

/**
 * A hidden test page for the app's feel: every haptic, sound and reward moment
 * on one screen, to try on a phone. Opened with ?feel=demo; not in any menu.
 */
const MOMENTS: { label: string; run: () => void }[] = [
  { label: "Payment successful", run: () => showPaymentSuccess({ amount: 501, title: "Rudrabhishek at Kashi Vishwanath" }) },
  { label: "Wallet top-up", run: () => showWalletTopUp(500) },
  { label: "Paid from wallet", run: () => showWalletPayment(501, { reason: "Rudrabhishek at Kashi Vishwanath" }) },
  { label: "Punya earned: friend joined", run: () => showPunyaWon(25, { reason: "Priya joined" }) },
  { label: "Punya earned: several friends", run: () => showPunyaWon(75, { reason: "Priya and 2 others joined" }) },
  { label: "Punya earned: today's gift", run: () => showPunyaWon(15, { reason: "Today's gift" }) },
  { label: "Punya spent", run: () => showPunyaSpent(25, { reason: "Reward redeemed" }) },
  { label: "Mala complete", run: () => showMalaComplete({ punya: 11, src: "/mala/rudraksha.webp" }) },
  { label: "3-day streak", run: () => showStreakMilestone(3) },
  { label: "7-day streak", run: () => showStreakMilestone(7) },
  { label: "40-day streak", run: () => showStreakMilestone(40) },
  { label: "1,000 Punya", run: () => showPunyaMilestone(1000) },
  { label: "Aarti complete", run: () => showAartiComplete({ deity: "Hanuman Ji", art: "/spot/deity-hanuman.webp" }) },
  {
    label: "Journey complete",
    run: () => showJourneyComplete({
      days: 21, deity: "Hanuman", art: "/spot/deity-hanuman.webp", mantra: "Om Ham Hanumate Namah",
      share: "I completed the 21-day Hanuman journey on Divasya. Om Ham Hanumate Namah.",
    }),
  },
  { label: "Puja booked", run: () => showPujaBooked({ name: "Rudrabhishek at Kashi Vishwanath", date: "2027-01-14" }) },
  { label: "Puja paid, then booked", run: () => { showPaymentSuccess({ amount: 1101, title: "Rudrabhishek" }); showPujaBooked({ name: "Rudrabhishek", date: "2027-01-14" }); } },
  { label: "Puja paid from wallet, then booked", run: () => { showWalletPayment(1101, { reason: "Rudrabhishek" }); showPujaBooked({ name: "Rudrabhishek", date: "2027-01-14" }); } },
  {
    label: "Gita chapter complete",
    run: () => showGitaChapter({
      chapter: 2, name: "Transcendental Knowledge", ref: "Chapter 2, verse 47",
      verse: "You have a right to your work, but never to its fruits. Let not the fruits of action be your motive, nor let your attachment be to inaction.",
    }),
  },
  { label: "Kids story finished", run: () => showKidsStory({ title: "Arjuna's Doubt", art: "/guides/gita-pair.webp" }) },
  { label: "Festival today", run: () => showFestivalToday({ name: "Makar Sankranti", art: "/spot/deity-surya.webp" }) },
  { label: "Birthday", run: () => showBirthday({ name: "Aarav", deity: "Mahadev", art: "/spot/deity-shiva.webp" }) },
];

/** The small ones: no full screen. */
const SMALL: { label: string; run: () => void }[] = [
  { label: "Prasad offered +11", run: () => showPunya(11, { reason: "Prasad offered" }) },
  { label: "Aarti offered +21", run: () => showPunya(21, { reason: "Aarti offered" }) },
  { label: "Journey day done", run: () => showJourneyDay({ day: 4, punya: 11 }) },
  { label: "Day 5 with Divasya", run: () => showDailyVisit(5) },
  { label: "Kundli ready", run: () => showKundliReady() },
  { label: "Diya lit", run: () => feel("diyaLit") },
  { label: "Match score ticks", run: () => [0, 180, 360, 540, 720].forEach((ms, i) => window.setTimeout(() => feel(i < 4 ? "countTick" : "verdict"), ms)) },
];

const EVENTS: { label: string; event: FeelEvent }[] = [
  { label: "Tap", event: "tap" },
  { label: "Select", event: "select" },
  { label: "Switch", event: "toggle" },
  { label: "Success", event: "success" },
  { label: "Warning", event: "warning" },
  { label: "Error", event: "error" },
  { label: "Report ready", event: "reportReady" },
  { label: "Post published", event: "posted" },
  { label: "Booking confirmed", event: "bookingConfirmed" },
  { label: "Long press", event: "longpress" },
  { label: "Milestone", event: "milestone" },
  { label: "Blessing", event: "blessing" },
  { label: "Story done", event: "storyDone" },
];

export function FeelDemoScreen() {
  const { back } = useApp();
  const btn: React.CSSProperties = {
    width: "100%", minHeight: 56, borderRadius: 16, background: "#F6F3FB", color: "#1C1C1E",
    fontSize: 16, fontWeight: 600, textAlign: "left", padding: "0 18px",
  };
  return (
    <div data-i18n-new data-no-feel style={{ minHeight: "100%", background: "#fff", padding: "calc(env(safe-area-inset-top, 0px) + 10px) 20px calc(env(safe-area-inset-bottom, 0px) + 120px)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, height: 48 }}>
        <button onClick={back} aria-label="Back" style={{ width: 40, height: 40, display: "grid", placeItems: "center" }}>
          <CaretLeft size={22} weight="bold" />
        </button>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "#1C1C1E" }}>Feel</h1>
      </div>
      <h2 style={{ margin: "18px 0 10px", fontSize: 17, fontWeight: 700, color: "#1C1C1E" }}>Reward moments</h2>
      <div style={{ display: "grid", gap: 10 }}>
        {MOMENTS.map((m) => <button key={m.label} style={{ ...btn, background: "#5B2EA6", color: "#fff" }} onClick={m.run}>{m.label}</button>)}
      </div>
      <h2 style={{ margin: "26px 0 10px", fontSize: 17, fontWeight: 700, color: "#1C1C1E" }}>Small moments</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {SMALL.map((m) => <button key={m.label} style={btn} onClick={m.run}>{m.label}</button>)}
      </div>
      <h2 style={{ margin: "26px 0 10px", fontSize: 17, fontWeight: 700, color: "#1C1C1E" }}>Haptics and sounds</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {EVENTS.map((e) => <button key={e.event} style={btn} onClick={() => feel(e.event)}>{e.label}</button>)}
      </div>
    </div>
  );
}
