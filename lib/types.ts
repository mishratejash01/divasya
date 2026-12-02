import type { ScreenName } from "@/components/app-context";

export type Profile = {
  id: string;
  name: string | null;
  dob: string | null; // YYYY-MM-DD
  tob: string | null; // HH:MM
  birthplace: string | null;
  current_location: string | null;
  gender: string | null;
  deity_id: string;
  rashi: string | null;
  nakshatra: string | null;
  onboarded: boolean;
  /** What brought them here, picked at onboarding (InterestKey values). Null
   *  or empty when skipped, and on every profile older than the question. */
  interests?: string[] | null;
};

// Onboarding interests. The keys are what profiles.interests stores, so a key
// is never renamed; the chip labels live with the onboarding step.
export const INTEREST_KEYS = ["kundli", "mantra", "temples", "panchang", "gita", "puja"] as const;
export type InterestKey = (typeof INTEREST_KEYS)[number];

// The screens each interest leads to, best first. Never "temple": Live Darshan
// is absent on iPhone (IOS_HIDDEN in components/nav-map.tsx).
export const INTEREST_SCREENS: Record<InterestKey, readonly ScreenName[]> = {
  kundli: ["kundli", "rashifal"],
  mantra: ["mala"],
  temples: ["sites", "sacred"],
  panchang: ["calendar", "panchang"],
  gita: ["gita", "kids"],
  puja: ["puja"],
};

/** The home "Picked for you" tiles: each chosen interest's best screen first,
 *  then second choices, up to `max`. Unknown keys (an old or hand-edited row)
 *  are ignored; no interests gives no tiles. */
export function pickForYou(interests: readonly string[] | null | undefined, max = 4): ScreenName[] {
  const keys = [...new Set(interests ?? [])].filter((k): k is InterestKey => Object.prototype.hasOwnProperty.call(INTEREST_SCREENS, k));
  const out: ScreenName[] = [];
  for (let round = 0; out.length < max; round++) {
    const row = keys.map((k) => INTEREST_SCREENS[k][round]).filter((s): s is ScreenName => !!s);
    if (!row.length) break;
    for (const s of row) if (out.length < max && !out.includes(s)) out.push(s);
  }
  return out;
}

export type UserState = {
  japa_lifetime: number;
  japa_today: number;
  last_japa: string | null;
  streak: number;
  punya: number;
  wallet: number;
};

export const EMPTY_STATE: UserState = {
  japa_lifetime: 0,
  japa_today: 0,
  last_japa: null,
  streak: 0,
  punya: 0,
  wallet: 0,
};
