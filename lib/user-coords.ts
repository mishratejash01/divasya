"use client";

// ============================================================================
//  DIVASYA · Where the person is, for their panchang
//
//  The panchang (sunrise, tithi at sunrise, Rahu Kaal…) depends on place. The
//  person's current location is asked at onboarding (profiles.current_location);
//  this hook turns it into coordinates through /api/geocode and remembers the
//  answer on the device. With no location known (a guest, or a place the
//  geocoder cannot find) it falls back to Hyderabad, as the app always did,
//  and says so through `source`.
// ============================================================================

import { useEffect, useState } from "react";
import { useApp } from "@/components/app-context";

export interface UserCoords {
  lat: number;
  lon: number;
  tz: string;
  /** a short place name to show next to the panchang */
  label: string;
  source: "profile" | "default";
}

export const DEFAULT_COORDS: UserCoords = {
  lat: 17.385, lon: 78.4867, tz: "Asia/Kolkata", label: "Hyderabad", source: "default",
};

const cacheKey = (place: string) => `divasya:geo:${place.trim().toLowerCase()}`;

function readCache(place: string): UserCoords | null {
  try {
    const raw = localStorage.getItem(cacheKey(place));
    const v = raw ? (JSON.parse(raw) as UserCoords) : null;
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lon) && v.tz ? v : null;
  } catch {
    return null;
  }
}

/** "Varanasi, Uttar Pradesh, India" → "Varanasi" */
export function shortPlace(display: string): string {
  return display.split(",")[0]?.trim() || display;
}

export function useUserCoords(): UserCoords {
  const { profile } = useApp();
  const place = (profile?.current_location || profile?.birthplace || "").trim();
  const [coords, setCoords] = useState<UserCoords>(() => (place && typeof window !== "undefined" && readCache(place)) || DEFAULT_COORDS);

  useEffect(() => {
    if (!place) { setCoords(DEFAULT_COORDS); return; }
    const cached = readCache(place);
    if (cached) { setCoords(cached); return; }
    let on = true;
    fetch(`/api/geocode?place=${encodeURIComponent(place)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((g: { lat: number; lon: number; tz: string; display: string } | null) => {
        if (!on) return;
        if (!g || !Number.isFinite(g.lat)) { setCoords(DEFAULT_COORDS); return; }
        const c: UserCoords = { lat: g.lat, lon: g.lon, tz: g.tz || "Asia/Kolkata", label: shortPlace(g.display || place), source: "profile" };
        try { localStorage.setItem(cacheKey(place), JSON.stringify(c)); } catch {}
        setCoords(c);
      })
      .catch(() => { if (on) setCoords(DEFAULT_COORDS); });
    return () => { on = false; };
  }, [place]);

  return coords;
}
