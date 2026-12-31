"use client";

// Moments that belong to the day rather than to a screen, mounted once in
// app-shell: the daily "Day N with Divasya" banner (a signed-in person's first
// open of the day, from the second day in a row) and the birthday blessing
// (once a year, on the profile's date of birth). Both wait until the person is
// in the app (past the splash and onboarding) and a moment has passed.
import { useEffect } from "react";
import { useApp } from "../app-context";
import { once, showBirthday, showDailyVisit } from "@/lib/feel";
import { deityFor, firstName, isBirthday, localDay, nextVisit, parseVisit } from "@/lib/feel-moments";

const SETTLE_MS = 1600;
const visitKey = (uid: string) => `divasya:visit:${uid}`;

export function MomentsWatcher() {
  const { user, profile, profileLoaded, needsOnboarding, loading } = useApp();
  const uid = user?.id ?? null;
  const ready = !!uid && !loading && profileLoaded && !needsOnboarding;

  useEffect(() => {
    if (!ready || !uid) return;
    const t = window.setTimeout(() => {
      const today = localDay();
      // the birthday first: the bigger moment
      if (profile?.dob && isBirthday(profile.dob, today) && once("birthday", uid, today.slice(0, 4))) {
        const d = deityFor(profile.deity_id);
        showBirthday({ name: firstName(profile.name), deity: d.name, art: d.art });
      }
      let raw: string | null = null;
      try { raw = localStorage.getItem(visitKey(uid)); } catch { /* storage off */ }
      const { state, show } = nextVisit(parseVisit(raw), today);
      try { localStorage.setItem(visitKey(uid), JSON.stringify(state)); } catch { /* storage off */ }
      if (show) showDailyVisit(show);
    }, SETTLE_MS);
    return () => window.clearTimeout(t);
    // once per signed-in session and day: the profile's own changes do not re-run it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, uid]);

  // the app left open past midnight: the next day's first look counts as its open
  useEffect(() => {
    if (!ready || !uid) return;
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      let raw: string | null = null;
      try { raw = localStorage.getItem(visitKey(uid)); } catch { /* storage off */ }
      const { state, show } = nextVisit(parseVisit(raw), localDay());
      try { localStorage.setItem(visitKey(uid), JSON.stringify(state)); } catch { /* storage off */ }
      if (show) showDailyVisit(show);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [ready, uid]);

  return null;
}
