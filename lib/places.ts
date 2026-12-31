// ============================================================================
//  DIVASYA · Place search (offline)
//  The city list behind the place dropdown (components/place-input.tsx).
//  public/places.json is built from GeoNames by scripts/build-places.py: every
//  Indian town of 5,000 people and over, plus the largest places worldwide.
//  Searched on the device, so typing never calls a geocoder (Nominatim allows
//  no autocomplete traffic). Indian places rank first.
// ============================================================================

export interface PlacesData {
  v: number;
  r: string[]; // regions (states)
  c: string[]; // countries
  z: string[]; // time zones
  p: [name: string, region: number, country: number, lat: number, lon: number, tz: number, popK: number][];
}

export interface Place {
  name: string;
  region: string; // "" when none
  country: string;
  lat: number;
  lon: number;
  tz: string;
  /** "Varanasi, Uttar Pradesh, India" */
  display: string;
  india: boolean;
}

interface Entry { place: Place; key: string; words: string[]; alt: string[]; regionKey: string; countryKey: string; rank: number }
export interface PlaceIndex { entries: Entry[] }

/** Lowercase, accents and punctuation stripped, spaces collapsed. */
export const normPlace = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

// Old and common spellings people still type for Indian places.
const ALIASES: Record<string, string[]> = {
  Mumbai: ["bombay"],
  Chennai: ["madras"],
  Kolkata: ["calcutta"],
  Bengaluru: ["bangalore"],
  Varanasi: ["banaras", "benares", "kashi"],
  Prayagraj: ["allahabad"],
  Gurugram: ["gurgaon"],
  Pune: ["poona"],
  Vadodara: ["baroda"],
  Thiruvananthapuram: ["trivandrum"],
  Kochi: ["cochin", "ernakulam"],
  Kozhikode: ["calicut"],
  Mysuru: ["mysore"],
  Mangaluru: ["mangalore"],
  Belagavi: ["belgaum"],
  Kalaburagi: ["gulbarga"],
  Puducherry: ["pondicherry"],
  Shimla: ["simla"],
  Kanpur: ["cawnpore"],
  Thanjavur: ["tanjore"],
  Tiruchirappalli: ["trichy", "trichinopoly"],
  Visakhapatnam: ["vizag", "vishakhapatnam"],
  Bhubaneswar: ["bhubaneshwar"],
  Ayodhya: ["faizabad"],
  Panjim: ["panaji"],
  Guwahati: ["gauhati"],
  Ujjain: ["avantika"],
  Mathura: ["muttra"],
};

const PER_INDIA = 150;

export function buildIndex(d: PlacesData): PlaceIndex {
  const entries: Entry[] = d.p.map(([name, r, c, lat, lon, z, popK]) => {
    const region = r >= 0 ? d.r[r] : "";
    const country = d.c[c];
    const india = country === "India";
    const display = name === country ? name : [name, region, country].filter(Boolean).join(", ");
    const key = normPlace(name);
    return {
      place: { name, region, country, lat, lon, tz: d.z[z], display, india },
      key,
      words: key.split(" ").slice(1),
      alt: india ? ALIASES[name] ?? [] : [],
      regionKey: normPlace(region),
      countryKey: normPlace(country),
      rank: (india ? PER_INDIA : 0) + Math.log10(popK * 1000 + 1) * 20,
    };
  });
  return { entries };
}

/** Edit distance, stopping early once it passes `max`. */
function within(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How well a name key matches the typed text: 0 means not at all. */
function nameScore(q: string, key: string, words: string[], alt: string[]): number {
  if (key === q) return 1000;
  if (key.startsWith(q)) return 800;
  if (alt.some((a) => a === q)) return 950;
  if (alt.some((a) => a.startsWith(q))) return 780;
  if (words.some((w) => w.startsWith(q))) return 600;
  if (q.length >= 3 && key[0] === q[0]) {
    const max = q.length >= 6 ? 2 : 1;
    let d = max + 1;
    for (let L = q.length - 1; L <= q.length + 1; L++) d = Math.min(d, within(q, key.slice(0, L), max));
    if (d <= max) return 400 - d * 100;
  }
  return 0;
}

/** Best places for the typed text, Indian places first. "varanasi, up" narrows by state or country. */
export function searchPlaces(index: PlaceIndex, text: string, limit = 6): Place[] {
  const [head, ...rest] = text.split(",");
  const q = normPlace(head);
  const where = normPlace(rest.join(" "));
  if (q.length < 2) return [];
  const scored: { e: Entry; s: number }[] = [];
  for (const e of index.entries) {
    let s = nameScore(q, e.key, e.words, e.alt);
    if (!s) continue;
    if (where) {
      const hit = e.regionKey.startsWith(where) || e.countryKey.startsWith(where) ||
        e.regionKey.split(" ").some((w) => w.startsWith(where)) || initials(e.regionKey) === where.replace(/ /g, "");
      s += hit ? 200 : -300;
    }
    scored.push({ e, s: s + e.rank });
  }
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map((x) => x.e.place);
}

// "uttar pradesh" -> "up", so "Varanasi, UP" narrows to the right state.
const initials = (s: string) => s.split(" ").map((w) => w[0] ?? "").join("");

// ---------- loading on the client (once per session) ----------

let loading: Promise<PlaceIndex> | null = null;

export function loadPlaces(): Promise<PlaceIndex> {
  if (!loading) {
    loading = fetch("/places.json")
      .then((r) => { if (!r.ok) throw new Error(`places ${r.status}`); return r.json() as Promise<PlacesData>; })
      .then(buildIndex)
      .catch((e) => { loading = null; throw e; });
  }
  return loading;
}
