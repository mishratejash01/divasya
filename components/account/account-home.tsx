"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { CaretRight, Check, Phone, ShareNetwork, SignOut, SpeakerHigh, Translate, UserCircle, UsersThree, Vibrate, Waveform } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { DevotionalIllustration, cx } from "../ui";
import { Iconify } from "../iconify";
import { NAV, NAV_ORDER, navEntries } from "../nav-map";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import { isIosApp } from "@/lib/platform";
import { LANGS, langInfo } from "@/lib/i18n/langs";
import { loadDict } from "@/lib/i18n/load";
import { setFeelSetting, useFeelSettings } from "@/lib/feel-settings";
import { feel } from "@/lib/feel";
import type { FeelSettings } from "@/lib/feel-core";
import { AcHead, authToken, signLine, signOf, useToast } from "./shared";
import s from "./account.module.css";

/** Google's four-colour G, drawn inline so it needs no network icon. */
function GoogleG() {
  return (
    <svg width="13" height="13" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Account and Menu in one: who you are and your wallet, then every section of
 * the app from the shared nav map as plain rows with their line art, then
 * settings (your details, language, sharing) and the way out.
 */
export function AccountHome({ title }: { title: string }) {
  // read straight through, not via useIsIosApp(): the hook reports false on
  // the first render, which showed iPhone-hidden rows for a moment. Safe here
  // because screens render only on the client (see app-shell Screen()).
  const iosApp = isIosApp();
  const { back, go, haptic, profile, user, logout, uiLang, setLang } = useApp();
  const toast = useToast();
  const [langOpen, setLangOpen] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  // The real balance, from the wallet ledger, never a client-side field.
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const token = await authToken();
        if (!token) return;
        const r = await fetch("/api/wallet/summary", { headers: { Authorization: `Bearer ${token}` } });
        if (r.ok && on) setBalance(((await r.json()) as { balance: number }).balance);
      } catch { /* the strip shows the wallet link without a number */ }
    })();
    // the installed app's own version; the web build has none to show
    import("@capacitor/app")
      .then(({ App }) => App.getInfo())
      .then((i) => { if (on && i?.version) setVersion(i.version); })
      .catch(() => {});
    return () => { on = false; };
  }, []);

  const name = profile?.name || "Devotee";
  const sign = signOf(profile);
  const line = signLine(profile);

  // How this account actually got in: the email for Google, the number for
  // phone. Shown rather than implied, so nobody forgets which login they used.
  const provider = user?.app_metadata?.provider;
  const signedInWith = user?.email ?? user?.phone ?? null;

  async function share() {
    haptic(8);
    const url = typeof window !== "undefined" ? window.location.origin : "";
    const text = "Divasya: Panchang, Kundli and daily darshan in one place.";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Divasya", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast.show("Link copied");
    } catch {
      /* dismissed the share sheet, or clipboard refused: nothing to report */
    }
  }

  const row = (key: string, icon: ReactNode, label: string, hint: string | null, run: () => void) => (
    <button key={key} className={s.row} onClick={run}>
      {icon}
      <span className={s.rowText}>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <CaretRight size={16} weight="bold" className={s.chev} />
    </button>
  );

  // Sound, Vibration and the spoken payment line: a switch fills the whole row
  const fs = useFeelSettings();
  const flip = (key: keyof FeelSettings) => {
    setFeelSetting(key, !fs[key]);
    feel("toggle");
  };
  const toggleRow = (key: keyof FeelSettings, icon: ReactNode, label: string, hint: string | null) => (
    <button key={key} type="button" className={s.row} role="switch" aria-checked={fs[key]} onClick={() => flip(key)}>
      {icon}
      <span className={s.rowText}>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <span className={cx(s.sw, fs[key] && s.swOn)} aria-hidden><i /></span>
    </button>
  );

  return (
    <div className={s.screen}>
      <AcHead title={title} onBack={back} />
      <div className={s.scroll}>
        <button className={s.me} onClick={() => { haptic(6); go("profile"); }}>
          {sign.art ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.meArt} src={sign.art} alt="" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.meArt} src="/user-rishi.webp" alt="" />
          )}
          <span className={s.meText}>
            <b>{name}</b>
            {line && <small>{line}</small>}
            {signedInWith && (
              <em>
                {provider === "phone" ? <Phone size={14} weight="bold" /> : provider === "google" ? <GoogleG /> : null}
                <span>{signedInWith}</span>
              </em>
            )}
          </span>
          <CaretRight size={18} weight="bold" className={s.chev} />
        </button>

        <button className={s.wallet} onClick={() => { haptic(6); go("wallet"); }}>
          <span>
            <small>Wallet</small>
            <b>{balance === null ? "Open wallet" : `₹${balance.toLocaleString("en-IN")}`}</b>
          </span>
          {/* Hidden in the iOS app (App Store payment rules). */}
          {!iosApp && <em className={s.pill}>Add money</em>}
        </button>

        {NAV_ORDER.map((id) => {
          const group = NAV[id];
          return (
            <section key={id} className={s.sec}>
              <h3 className={s.h}>{group.title}</h3>
              <div className={s.rows}>
                {navEntries(group, iosApp).map((e, i) =>
                  row(
                    `${e.label}-${i}`,
                    e.art ? (
                      <DevotionalIllustration name={e.art} className={s.rowArt} />
                    ) : (
                      <span className={s.rowIc}><Iconify icon={e.icon} width={24} height={24} /></span>
                    ),
                    e.label,
                    e.hint ? e.hint.replace(/ & /g, " and ") : null,
                    () => { haptic(6); go(e.to, e.params); },
                  ),
                )}
              </div>
            </section>
          );
        })}

        <section className={s.sec}>
          <h3 className={s.h}>Settings</h3>
          <div className={s.rows}>
            {row("details", <span className={s.rowIc}><UserCircle size={26} /></span>, "Your details", "Name, birth details and your deity", () => { haptic(6); go("profile"); })}
            {row("lang", <span className={s.rowIc}><Translate size={26} /></span>, "Language", langInfo(uiLang).native, () => { haptic(6); setLangOpen(true); })}
            {toggleRow("sound", <span className={s.rowIc}><SpeakerHigh size={26} /></span>, "Sound", null)}
            {toggleRow("vibration", <span className={s.rowIc}><Vibrate size={26} /></span>, "Vibration", null)}
            {fs.sound && toggleRow("voice", <span className={s.rowIc}><Waveform size={26} /></span>, "Spoken payment confirmation", "Says it aloud when a payment goes through")}
            {row("refer", <span className={s.rowIc}><ShareNetwork size={26} /></span>, "Refer and earn", "Invite friends and family to Divasya", () => { haptic(6); go("refer"); })}
            {row("community", <span className={s.rowIc}><UsersThree size={26} /></span>, "Community", "Share thoughts, prayers and darshan", () => { haptic(6); go("community"); })}
          </div>
        </section>

        <button className={s.out} onClick={() => { haptic(8); void logout(); }}>
          <SignOut size={18} weight="bold" />
          Sign out
        </button>
        {version && <p className={s.ver}>Divasya {version}</p>}
      </div>

      <BottomSheet
        open={langOpen}
        onClose={() => setLangOpen(false)}
        title="Language"
        className={s.sheetBox}
        style={{ "--sheet-bg": "#fff", "--sheet-grab": "#EDE7DE", "--sheet-scrim": "rgba(20,14,30,.42)" } as CSSProperties}
      >
        {/* each language named in its own script, never translated */}
        <div className={s.langs} translate="no">
          {LANGS.map((l) => (
            <button
              key={l.code}
              className={cx(uiLang === l.code && s.on)}
              aria-label={l.english}
              aria-pressed={uiLang === l.code}
              // the dictionary starts loading as the finger lands, so the
              // switch shows the moment the sheet closes (no reload, ever)
              onPointerDown={() => { void loadDict(l.code); }}
              onClick={() => { haptic(10); setLang(l.code); setLangOpen(false); }}
            >
              <b>{l.native}</b>
              <Check size={18} weight="bold" />
            </button>
          ))}
        </div>
      </BottomSheet>

      {toast.node}
    </div>
  );
}
