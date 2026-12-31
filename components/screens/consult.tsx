"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CaretLeft, Check, Clock, Gift, PaperPlaneTilt, ShieldCheck, Star, Wallet } from "@phosphor-icons/react";
import { IconChat } from "../icons";
import { useApp } from "../app-context";
import { Avatar, cx, FilterChips, Typing } from "../ui";
import { ChatLine, UserAvatar } from "../chat-line";
import { PageHeader } from "../page-header";
import { ASTROLOGERS } from "@/lib/demo";
import { useCatalog, getAstrologers } from "@/lib/catalog";
import { streamChat, ChatMsg, logEvent } from "@/lib/chat";
import * as db from "@/lib/db";

/* ---------------- Directory ---------------- */

// Chat action ground. Classic sky blue (#87CEEB) carries white type at 1.7:1
// and is simply unreadable; this holds the blue while clearing 4.8:1.
const CHAT_BLUE = "#1478B0";
// The verified tick, in the blue people already read as "verified".
const VERIFIED_BLUE = "#1D9BF0";
// Rating star — golden, not the app's orange. A rating is its own convention
// and reads wrong in the brand accent.
const STAR_GOLD = "#E9A800";

/** The live astrologer directory, kept for when consultations open. */
export function ConsultDirectory() {
  const { back, go, wallet } = useApp();
  const astrologers = useCatalog(getAstrologers, ASTROLOGERS);
  const [tag, setTag] = useState("All");

  // Filters are built from the practitioners actually listed, so the row never
  // offers a skill nobody here has. Six busiest tags — beyond that the strip
  // is longer than the list it filters.
  const counts = new Map<string, number>();
  astrologers.forEach((a) => a.tags?.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
  const tags = ["All", ...[...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([t]) => t)];
  const shown = tag === "All" ? astrologers : astrologers.filter((a) => a.tags?.includes(tag));

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Consult Astrologers"
        subtitle="Verified astrologers, on call"
        onBack={back}
        gradient="linear-gradient(135deg, #153C6B 0%, #0A1F3B 100%)"
        shadow="rgba(10,31,59,0.30)"
        right={
          <span className="flex items-center gap-1.5">
            <Wallet size={17} weight="bold" />
            <span className="text-[13px] tnum font-medium">₹{wallet}</span>
          </span>
        }
      />

      <div className="flex-1 overflow-y-auto screen-bottom no-scrollbar">
        {/* Promotional band — deep ground, not another pale card, so the offer
            actually reads as an offer. */}
        <div className="gutter pt-2">
          <div
            className="flex items-center gap-3 rounded-2xl px-3 py-2.5"
            style={{ background: "linear-gradient(140deg, #7E1D2E, #46101C)" }}
          >
            <Gift size={20} weight="regular" className="shrink-0 text-white" />
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-white">Your first chat is free</div>
              <div className="truncate text-[10.5px] text-white/75">
                Talk to any verified astrologer · no queue
              </div>
            </div>
          </div>
        </div>

        {/* Skill filter — the shared chip block, under the offer. */}
        <FilterChips
          chips={tags.map((t) => ({ id: t, label: t }))}
          active={tag}
          onSelect={setTag}
        />

        <div className="gutter pt-1">
          {shown.map((a) => (
            // One tap target for the whole row; the Chat block is the visible
            // affordance, not a nested button. No card and no divider — the rows
            // sit on the white ground, separated by their own breathing room.
            <button
              key={a.id}
              onClick={() => go("consultChat", { astrologerId: a.id })}
              className="w-full py-3.5 text-left"
            >
              <div className="flex gap-2.5">
                <span className="relative shrink-0">
                  {/* status prop draws the online/busy dot */}
                  <Avatar name={a.name} size={46} tint={a.grad[0]} photo={a.photo} status={a.status} />
                  <span
                    className="absolute -bottom-0.5 -left-0.5 grid h-[15px] w-[15px] place-items-center rounded-full"
                    style={{ background: VERIFIED_BLUE, border: "2px solid var(--surface)" }}
                  >
                    <Check size={8} weight="bold" className="text-white" />
                  </span>
                </span>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium text-ink">{a.name}</div>
                  <div className="truncate text-[10.5px] text-muted">{a.specialty}</div>
                  {/* Languages matter more than anything else here when you are
                      choosing who to talk to, and were sitting unused in the
                      data. */}
                  <div className="mt-0.5 truncate text-[10px] tnum text-muted">
                    {a.langs} · {a.exp}y exp
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="flex items-center gap-1 text-[10.5px] tnum">
                    <Star size={11} weight="fill" style={{ color: STAR_GOLD }} />
                    <span className="font-medium text-ink">{a.rating}</span>
                  </span>
                  <span className="text-[9.5px] tnum text-muted">{a.orders} orders</span>
                </div>
              </div>

              {/* Price and availability against the action — no divider line
                  inside the row, so each astrologer reads as one block. */}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-[11px] tnum lg:text-[12px]">
                  {a.status === "online" ? (
                    <span className="font-medium text-[var(--good)]">Free first chat</span>
                  ) : (
                    <span className="flex items-center gap-1 text-muted">
                      <Clock size={11} weight="bold" className="lg:hidden" />
                      <Clock size={14} weight="bold" className="hidden lg:inline" /> {a.wait}
                    </span>
                  )}
                  <span className="truncate text-muted">· ₹{a.rate}/min</span>
                </span>
                <span
                  className="flex shrink-0 items-center gap-1.5 rounded-[6px] px-3.5 py-1.5 text-[11.5px] text-white lg:gap-2 lg:px-5 lg:py-2.5 lg:text-[13px]"
                  style={{ background: CHAT_BLUE }}
                >
                  <IconChat size={14} strokeWidth={1.7} className="lg:hidden" />
                  <IconChat size={17} strokeWidth={1.7} className="hidden lg:block" /> Chat
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Live consult chat + wallet ---------------- */
const FREE_SECONDS = 300;
const RECHARGE = [50, 100, 200, 500];

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/** The astrologer chat, kept for when consultations open. */
export function ConsultChat() {
  const { back, screen, wallet, addWallet, haptic, profile, user, lang, uiLang } = useApp();
  const astrologers = useCatalog(getAstrologers, ASTROLOGERS);
  const astroId = (screen.params?.astrologerId as string) || "a1";
  const astro = astrologers.find((a) => a.id === astroId) ?? astrologers[0];
  const first = profile?.name?.split(" ")[0] || "ji";
  const thread = `consult:${astro.id}`;

  const [phase, setPhase] = useState<"free" | "ended" | "paid">("free");
  const [freeLeft, setFreeLeft] = useState(FREE_SECONDS);
  const [paidElapsed, setPaidElapsed] = useState(0);
  const [recharged, setRecharged] = useState(0);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const short = astro.name.replace(/^(Acharya|Pandit|Jyotishi|Dr\.?|Guru Maa) /, "");
  const greet = lang === "hi"
    ? `नमस्ते ${first}। मैं ${short}। मैंने आपकी कुंडली खोल ली है। आप निःसंकोच अपना प्रश्न पूछिए।`
    : `Namaste ${first}. I am ${short}. I have your kundli open. Please ask your question freely.`;

  // free countdown
  useEffect(() => {
    if (phase !== "free") return;
    if (freeLeft <= 0) { setPhase("ended"); haptic([10, 40, 10]); return; }
    const id = setTimeout(() => setFreeLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, freeLeft, haptic]);

  // paid meter
  const paidSpent = Math.floor((paidElapsed * astro.rate) / 60);
  const balanceLeft = recharged - paidSpent;
  useEffect(() => {
    if (phase !== "paid") return;
    if (balanceLeft <= 0) { setPhase("ended"); return; }
    const id = setTimeout(() => setPaidElapsed((s) => s + 1), 1000);
    return () => clearTimeout(id);
  }, [phase, paidElapsed, balanceLeft]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  // load persisted consult history with this astrologer
  useEffect(() => {
    if (!user) return;
    let on = true;
    db.getMessages(user.id, thread).then((m) => { if (on && m.length) setMessages(m); });
    return () => { on = false; };
  }, [thread, user]);

  function recharge(amt: number) {
    addWallet(amt);
    setRecharged((r) => r - paidSpent + amt); // reset meter baseline
    setPaidElapsed(0);
    setPhase("paid");
    haptic(14);
    logEvent("wallet_recharge", { amt, astrologer: astro.id });
  }

  async function send(text: string) {
    if (!text.trim() || streaming || phase === "ended") return;
    setInput("");
    const convo: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages([...convo, { role: "assistant", content: "" }]);
    setStreaming(true);
    let result = { text: "", fallback: false };
    try {
      result = await streamChat({ mode: "consult", astrologerId: astro.id, messages: convo, profile, lang: uiLang }, (_c, f) =>
        setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: f }; return c; })
      );
    } finally {
      setStreaming(false); logEvent("consult_chat", { astrologer: astro.id });
      if (user && result.text && !result.fallback) db.addMessages(user.id, thread, [{ role: "user", content: text }, { role: "assistant", content: result.text }]);
    }
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Yellow header, bare caret — a circle around a back arrow is a frame
          doing no work. The subtitle carries the live state: while a reply is
          streaming it reads typing, the way a chat should. */}
      <div
        className="flex shrink-0 items-center gap-2.5 gutter"
        style={{
          background: "linear-gradient(135deg, #153C6B 0%, #0A1F3B 100%)", borderBottomLeftRadius: 16, borderBottomRightRadius: 16,
          paddingTop: "calc(env(safe-area-inset-top, 0px) + 14px)",
          paddingBottom: 14,
        }}
      >
        <button onClick={back} aria-label="Back" className="shrink-0">
          <CaretLeft size={20} weight="regular" className="text-[#FDEFD6]" />
        </button>
        <Avatar name={astro.name} size={34} tint={astro.grad[0]} photo={astro.photo} status="online" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium text-[#FDEFD6]">{astro.name}</div>
          <div className="text-[10px] text-[#F3D6B0]">
            {streaming ? (lang === "hi" ? "लिख रहे हैं…" : "typing…") : (lang === "hi" ? "अभी ऑनलाइन" : "Online now")}
          </div>
        </div>
        {/* Timer as a labelled readout, not a chip: the number is what matters,
            so it leads, with what it counts named beneath in small caps-free
            text. A pill made it look like a button that toggles something. */}
        <button
          onClick={() => phase === "free" && setFreeLeft(8)}
          className="shrink-0 text-right leading-none"
        >
          <span className="block text-[15px] tnum font-medium leading-none text-[#FDEFD6]">
            {phase === "free" && fmt(freeLeft)}
            {phase === "paid" && `₹${Math.max(balanceLeft, 0)}`}
            {phase === "ended" && "0:00"}
          </span>
          <span className="mt-1 block text-[9px] leading-none text-[#F3D6B0]">
            {phase === "free" && (lang === "hi" ? "मुफ़्त समय" : "free left")}
            {phase === "paid" && (lang === "hi" ? "बैलेंस" : "balance")}
            {phase === "ended" && (lang === "hi" ? "सत्र समाप्त" : "session ended")}
          </span>
        </button>
      </div>

      {phase === "paid" && (
        <div className="gutter py-1 text-center text-[10px] tnum text-muted" style={{ background: "var(--surface)" }}>
          {fmt(paidElapsed)} · ₹{paidSpent} {lang === "hi" ? "खर्च" : "spent"} · ₹{astro.rate}/{lang === "hi" ? "मिनट" : "min"}
        </div>
      )}

      {/* Transcript on its own ground so the white bubbles read as bubbles. On
          desktop it is a centred, readable column rather than messages stranded
          against the left edge of a very wide window. */}
      <div
        ref={scroller}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 no-scrollbar"
        style={{ background: "var(--surface)" }}
      >
        <div className="mx-auto flex w-full flex-col gap-5 gutter lg:max-w-3xl">
          <Row role="assistant" astroName={astro.name} tint={astro.grad[0]} photo={astro.photo}>{greet}</Row>
          {messages.map((m, i) =>
            m.role === "user"
              ? <Row key={i} role="user" you={profile?.name?.split(" ")[0] || (lang === "hi" ? "आप" : "You")}>{m.content}</Row>
              : <Row key={i} role="assistant" astroName={astro.name} tint={astro.grad[0]} photo={astro.photo}>
                  {m.content || <Typing />}
                </Row>
          )}
        </div>
      </div>

      {/* recharge overlay */}
      <AnimatePresence>
        {phase === "ended" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.42)" }}>
            <motion.div initial={{ y: 60 }} animate={{ y: 0 }}
              className="w-full rounded-t-3xl p-4" style={{ background: "var(--surface)", borderTop: "1px solid var(--line-gold)", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 22px)" }}>
              <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ background: "var(--line-strong)" }} />
              <div className="font-display text-lg text-ink">{lang === "hi" ? `${astro.name.split(" ").slice(-1)[0]} के साथ जारी रखें` : `Continue with ${astro.name.split(" ").slice(-1)[0]}`}</div>
              <div className="mt-1 text-[11px] text-muted">{lang === "hi" ? `आपका मुफ़्त सत्र समाप्त हुआ। ₹${astro.rate}/मिनट पर बात जारी रखने के लिए वॉलेट रिचार्ज करें।` : `Your free session ended. Recharge your wallet to keep chatting at ₹${astro.rate}/min.`}</div>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {RECHARGE.map((amt) => (
                  <button key={amt} onClick={() => recharge(amt)}
                    className={cx("rounded-2xl py-3 text-[12.5px]", amt === 100 ? "btn-saffron" : "surface text-ink")}>
                    ₹{amt}
                  </button>
                ))}
              </div>
              <div className="mt-2 text-center text-[10px] text-muted">{lang === "hi" ? "100% सुरक्षित भुगतान · UPI / कार्ड / वॉलेट" : "100% safe payments · UPI / Cards / Wallet"}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer, pinned. Its own ground and a top rule so it reads as a fixed
          bar rather than the last thing on the page. */}
      <div
        className="chat-composer relative z-20 shrink-0 gutter pt-2"
        style={{ background: "var(--surface)", borderTop: "1px solid var(--line)" }}
      >
        <div className="mx-auto flex w-full items-center gap-2 lg:max-w-3xl">
          <input value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(input)}
            placeholder={phase === "ended" ? (lang === "hi" ? "जारी रखने के लिए रिचार्ज करें…" : "Recharge to continue…") : (lang === "hi" ? "अपना प्रश्न लिखिए…" : "Type your question…")}
            disabled={phase === "ended"}
            className="flex-1 rounded-[8px] px-3 py-2.5 text-[12.5px] text-ink outline-none placeholder:text-muted disabled:opacity-50 lg:py-3 lg:text-[13.5px]"
            style={{ background: "var(--surface-2)", border: "1px solid var(--line-strong)" }} />
          <button onClick={() => send(input)} disabled={streaming || phase === "ended"}
            aria-label="Send" onPointerDown={(e) => e.preventDefault()}
            className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[8px] btn-saffron disabled:opacity-50 lg:h-11 lg:w-11">
            <PaperPlaneTilt size={15} weight="fill" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** A line of the transcript — left-aligned, no bubble, avatar and name. */
function Row({ role, children, astroName, tint, photo, you }: {
  role: "user" | "assistant";
  children: React.ReactNode;
  astroName?: string;
  tint?: string;
  photo?: string;
  you?: string;
}) {
  if (role === "user")
    return <ChatLine mine avatar={<UserAvatar size={28} />} name={you || "You"}>{children}</ChatLine>;
  return (
    <ChatLine avatar={<Avatar name={astroName || "A"} size={28} tint={tint} photo={photo} />} name={astroName || "Astrologer"}>
      {children}
    </ChatLine>
  );
}

/* ---------------- Coming soon ---------------- */
// Consultations with astrologers are not open yet. Until they are, both entry
// points land here; AI Jyotishi is offered meanwhile.
export function ConsultScreen() {
  const { back, go, haptic } = useApp();
  return (
    <div data-i18n-new style={{ minHeight: "100%", background: "#FFFFFF", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", padding: "calc(env(safe-area-inset-top, 0px) + 10px) 12px 0", height: 54 }}>
        <button onClick={back} aria-label="Back" style={{ width: 40, height: 40, display: "grid", placeItems: "center", border: 0, background: "transparent", color: "#1C1C1E" }}>
          <CaretLeft size={22} weight="bold" />
        </button>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 32px calc(env(safe-area-inset-bottom, 0px) + 120px)", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/home/tools/talk-jyotishi.webp" alt="" style={{ width: 168, height: 168, objectFit: "contain" }} />
        <h1 style={{ margin: "22px 0 0", fontSize: 26, fontWeight: 600, letterSpacing: "-.02em", color: "#1C1C1E" }}>Talk to an Astrologer</h1>
        <p style={{ margin: "10px 0 0", fontSize: 17, fontWeight: 500, color: "#1C1C1E" }}>Coming soon</p>
        <button
          onClick={() => { haptic(8); go("ai", { mode: "jyotishi" }); }}
          style={{ marginTop: 30, height: 50, padding: "0 26px", borderRadius: 999, border: 0, background: "#5B2EA6", color: "#FFFFFF", fontSize: 16, fontWeight: 600 }}
        >
          Ask AI Jyotishi now
        </button>
      </div>
    </div>
  );
}

export function ConsultChatScreen() {
  return <ConsultScreen />;
}
