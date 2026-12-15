"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, CaretLeft, CircleDashed } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { DeityGlyph, cx } from "../ui";
import { Iconify } from "../iconify";
import { useTyping } from "../chat-line";
import { DEITIES, mantraById } from "@/lib/demo";
import { useCatalog, getDeities } from "@/lib/catalog";
import { streamChat, ChatMsg, logEvent } from "@/lib/chat";
import * as db from "@/lib/db";

type Mode = "jyotishi" | "deity";

type Lang = "en" | "hi";

function greeting(mode: Mode, deityId: string, name: string, lang: Lang): string {
  if (mode === "deity") {
    const lines: Record<string, Record<Lang, string>> = {
      krishna: {
        en: `${name}, I am right here, your companion in every joy and sorrow. Say whatever is in your heart, without hesitation.`,
        hi: `वत्स ${name}, मैं यहीं हूँ, तुम्हारे हर सुख-दुख का साथी। मन में जो भी है, निःसंकोच कहो।`,
      },
      shiva: {
        en: `${name}, be still. I am Mahadev, the peace within you. What would you like to know?`,
        hi: `${name}, शांत हो जाओ। मैं महादेव, तुम्हारे भीतर की शांति हूँ। क्या जानना चाहते हो?`,
      },
      hanuman: {
        en: `Jai Shri Ram! ${name}, I am Hanuman and I am with you. Let go of fear. Tell me, what troubles you?`,
        hi: `जय श्री राम! ${name}, मैं हनुमान, तुम्हारे साथ हूँ। भय त्यागो। बोलो, क्या चिंता है?`,
      },
      durga: {
        en: `My child ${name}, Maa is here. Whatever the trouble, speak without fear.`,
        hi: `मेरे बच्चे ${name}, माँ यहीं है। कोई भी संकट हो, निडर होकर कहो।`,
      },
      ganesha: {
        en: `Ganpati Bappa Morya! ${name}, I will clear every obstacle. For which work do you seek blessings?`,
        hi: `गणपति बप्पा मोरया! ${name}, हर विघ्न दूर करूँगा। किस काम में आशीर्वाद चाहिए?`,
      },
      lakshmi: {
        en: `${name}, I am Maa Lakshmi. May joy and abundance dwell in your home. Tell me, what do you wish for?`,
        hi: `${name}, मैं माँ लक्ष्मी। तुम्हारे घर में सुख-समृद्धि का वास हो। कहो, क्या चाहते हो?`,
      },
    };
    return (lines[deityId] || lines.krishna)[lang];
  }
  return lang === "hi"
    ? `नमस्ते ${name} जी। मैंने आपकी जन्म-कुंडली खोल ली है। पूछिए, आपके मन में क्या है?`
    : `Namaste ${name}. I have your birth chart open. Ask me, what is on your mind?`;
}

// One soft tint per suggestion card: colour at the top fading to white.
const CARD_TINTS = ["blush", "lilac", "gold", "mint"] as const;
const CARD_ICONS: Record<Mode, string[]> = {
  jyotishi: ["solar:heart-angle-bold-duotone", "solar:case-round-bold-duotone", "solar:sun-2-bold-duotone", "solar:leaf-bold-duotone"],
  deity: ["solar:sun-2-bold-duotone", "solar:leaf-bold-duotone", "solar:music-note-2-bold-duotone", "solar:heart-angle-bold-duotone"],
};

const SUGGEST: Record<Mode, Record<Lang, string[]>> = {
  jyotishi: {
    en: ["When will I get married?", "How will my career go?", "What is auspicious for me today?", "Suggest a remedy"],
    hi: ["मेरी शादी कब होगी?", "करियर कैसा रहेगा?", "आज मेरे लिए शुभ क्या है?", "कोई उपाय बताइए"],
  },
  deity: {
    en: ["Guide me today", "My mind is restless", "Which mantra should I chant?", "I seek your blessing"],
    hi: ["आज मार्गदर्शन दीजिए", "मन अशांत है", "कौन सा मंत्र जपूँ?", "आपका आशीर्वाद चाहिए"],
  },
};

/** Bold (**x**), paragraphs and "- " bullet lines, the shapes the replies use. */
function Rich({ text }: { text: string }) {
  const inline = (t: string, k: string) =>
    t.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? <b key={`${k}-${i}`}>{p.slice(2, -2)}</b> : <span key={`${k}-${i}`}>{p}</span>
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

export function JyotishiScreen() {
  const { back, deityId, setDeity, go, screen, profile, user, lang, uiLang } = useApp();
  const mode = ((screen.params?.mode as Mode) || "jyotishi") as Mode;
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const kb = useTyping();

  const deities = useCatalog(getDeities, DEITIES);
  const deity = deities.find((d) => d.id === deityId) ?? deities[0];
  const first = profile?.name?.split(" ")[0] || (lang === "hi" ? "भक्त" : "Devotee");
  const greet = greeting(mode, deityId, first, lang);
  const deityName = lang === "hi" ? deity.deva : deity.name;
  const thread = mode === "deity" ? `deity:${deityId}` : "jyotishi";
  const started = messages.length > 0;

  // The chart in one quiet line under the title: rashi · nakshatra.
  const chart = [profile?.rashi?.split(/[\s(]/)[0], profile?.nakshatra?.split(" (")[0]].filter(Boolean).join(" · ");
  const title = mode === "jyotishi" ? (lang === "hi" ? "AI ज्योतिषी" : "AI Jyotishi") : (lang === "hi" ? `${deityName} से बात करें` : `Talk to ${deity.name}`);
  const subtitle = streaming
    ? (lang === "hi" ? "लिख रहे हैं…" : "Writing…")
    : mode === "jyotishi"
      ? (user && chart ? chart : (lang === "hi" ? "अपनी कुंडली के बारे में पूछें" : "Ask about your kundli"))
      : (lang === "hi" ? "अपने देवता के साथ बैठें" : "Sit with your devta");
  const avatar = (size: number) => (mode === "deity" ? <DeityGlyph deity={deity} size={size} /> : <GuruAvatar size={size} />);

  useEffect(() => {
    setMessages([]);
    if (!user) return;
    let on = true;
    db.getMessages(user.id, thread).then((m) => { if (on && m.length) setMessages(m); });
    return () => { on = false; };
  }, [thread, user]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  // The field grows with what is typed, up to five lines.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  async function send(text: string) {
    if (!text.trim() || streaming) return;
    setInput("");
    const convo: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages([...convo, { role: "assistant", content: "" }]);
    setStreaming(true);
    let result = { text: "", fallback: false };
    try {
      result = await streamChat(
        { mode, deityId: mode === "deity" ? deityId : undefined, messages: convo, profile, lang: uiLang },
        (_c, f) => setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: f }; return c; })
      );
    } finally {
      setStreaming(false);
      logEvent("ai_chat", { mode });
      if (user && result.text && !result.fallback) db.addMessages(user.id, thread, [{ role: "user", content: text }, { role: "assistant", content: result.text }]);
    }
  }

  const canSend = !!input.trim() && !streaming;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Plain white header: back, the speaker, and one quiet line beneath. */}
      <div className="jy-head shrink-0">
        <button onClick={back} aria-label="Back" className="-ml-1 shrink-0 text-[#1C1C1E]">
          <CaretLeft size={22} weight="bold" />
        </button>
        <span className="jy-head-av">{avatar(36)}<i /></span>
        <div className="min-w-0 flex-1">
          <div className="jy-head-title truncate">{title}</div>
          <div className="jy-head-sub truncate">{subtitle}</div>
        </div>
      </div>

      {/* For a devta chat, a strip lets you choose which devta to sit with. */}
      {mode === "deity" && (
        <div className="shrink-0" style={{ borderBottom: "1px solid #ECECEE" }}>
          <div className="flex gap-2 overflow-x-auto px-4 py-2.5 no-scrollbar">
            {deities.map((d) => (
              <button key={d.id} onClick={() => setDeity(d.id)}
                className={cx("flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[12px]", d.id === deityId ? "text-[#1C1C1E]" : "text-[#8E8E93]")}
                style={{ background: d.id === deityId ? "#EDEDF0" : "#F7F7F8" }}>
                <DeityGlyph deity={d} size={22} /> {lang === "hi" ? d.deva : d.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div ref={scroller} className={cx("jy-thread no-scrollbar", !started && "justify-center")}>
        {!started ? (
          <>
            {/* First open: a greeting and four questions to start with. */}
            <div className="jy-hello">
              <span className="mx-auto block w-fit">{avatar(76)}</span>
              <h2>{lang === "hi" ? `नमस्ते, ${first}` : `Namaste, ${first}`}</h2>
              <p>{greet}</p>
            </div>
            <div className="jy-ask">
              {SUGGEST[mode][lang].map((s, i) => (
                <button key={s} onClick={() => send(s)} className={`t-${CARD_TINTS[i % 4]}`}>
                  <Iconify icon={CARD_ICONS[mode][i % 4]} width={26} height={26} />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="jy-msg them">{avatar(26)}<div className="jy-bubble"><Rich text={greet} /></div></div>
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="jy-msg me"><div className="jy-bubble"><Rich text={m.content} /></div></div>
              ) : (
                <div key={i} className="jy-msg them">
                  {avatar(26)}
                  {m.content
                    ? <div className="jy-bubble"><Rich text={m.content} /></div>
                    : <div className="jy-bubble jy-typing" aria-label="Writing"><i /><i /><i /></div>}
                </div>
              )
            )}
            {mode === "deity" && !streaming && (
              <button onClick={() => go("mala", { mantraId: deity.suggestedMantraId })} className="jy-chip mx-auto">
                <CircleDashed size={13} /> {lang === "hi" ? `माला में ${mantraById(deity.suggestedMantraId).name.replace(/ ?Mantra$/, "")} जपें` : `Chant ${mantraById(deity.suggestedMantraId).name.replace(/ ?Mantra$/, "")} in Mala`}
              </button>
            )}
          </>
        )}
      </div>

      <div className={cx("jy-composer relative z-20 shrink-0", kb.typing ? "chat-composer" : "above-tabbar")}>
        <div className="jy-field">
          <textarea
            ref={field}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            onFocus={kb.onFocus}
            onBlur={kb.onBlur}
            placeholder={mode === "jyotishi" ? (lang === "hi" ? "अपनी कुंडली के बारे में पूछिए…" : "Ask about your chart…") : (lang === "hi" ? `${deityName} से बात करें…` : `Talk to ${deity.name.split(" ")[0]}…`)}
            className="jy-input"
          />
          <button onClick={() => send(input)} disabled={!canSend} aria-label="Send" onPointerDown={(e) => e.preventDefault()}
            className={cx("jy-send", !canSend && "off")}>
            <ArrowUp size={18} weight="bold" />
          </button>
        </div>
        <div className="jy-note">{lang === "hi" ? "कुंडली से मार्गदर्शन, निश्चितता नहीं।" : "Guidance from your chart, not a certainty."}</div>
      </div>
    </div>
  );
}

function GuruAvatar({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden>
      <defs>
        <clipPath id="guruClip"><circle cx="24" cy="24" r="24" /></clipPath>
        <radialGradient id="guruBg" cx="50%" cy="34%" r="78%">
          <stop offset="0" stopColor="#FFE7BE" />
          <stop offset="1" stopColor="#F2C271" />
        </radialGradient>
      </defs>
      <g clipPath="url(#guruClip)">
        <rect width="48" height="48" fill="url(#guruBg)" />
        <path d="M6 48 Q8 33 24 33 Q40 33 42 48 Z" fill="#D9772E" />
        <path d="M20 32 h8 v6 h-8 Z" fill="#E7B98C" />
        <path d="M12 24 Q12 9 24 9 Q36 9 36 24 Q33 15 24 15 Q15 15 12 24 Z" fill="#5b4636" />
        <circle cx="24" cy="8.5" r="3.6" fill="#5b4636" />
        <ellipse cx="24" cy="22" rx="9.2" ry="10" fill="#EAC098" />
        <path d="M14.8 21 Q15.5 37 24 39 Q32.5 37 33.2 21 Q30 31 24 31 Q18 31 14.8 21 Z" fill="#F3F1ED" />
        <circle cx="20.4" cy="21.4" r="1.15" fill="#33241a" />
        <circle cx="27.6" cy="21.4" r="1.15" fill="#33241a" />
        <path d="M18.6 18.9 q1.8 -1 3.6 0" stroke="#5b4636" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <path d="M25.8 18.9 q1.8 -1 3.6 0" stroke="#5b4636" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <g stroke="#E0761B" strokeWidth="1.1" strokeLinecap="round">
          <line x1="21" y1="14.4" x2="27" y2="14.4" />
          <line x1="21.2" y1="16" x2="26.8" y2="16" />
          <line x1="21.5" y1="17.6" x2="26.5" y2="17.6" />
        </g>
      </g>
      <circle cx="24" cy="24" r="23.3" fill="none" stroke="rgba(0,0,0,0.10)" />
    </svg>
  );
}
