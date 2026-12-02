// Google Maps directions links for temples and sacred sites.
// Format per Google's Maps URLs documentation (read 2026-12-01):
// https://developers.google.com/maps/documentation/urls/get-started
//   https://www.google.com/maps/dir/?api=1&destination=<encoded>
// No origin: Maps starts from the user's current location. Needs no API key.

export type MapsPlace = {
  name: string;
  place?: string;
  state?: string;
  country?: string;
  lat?: number;
  lon?: number;
};

const DIR = "https://www.google.com/maps/dir/?api=1&destination=";

const validCoord = (v: number | undefined, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;

/** The plain destination text: "lat,lon" when both are valid, else the named parts. */
export function destinationFor(p: MapsPlace): string {
  if (validCoord(p.lat, 90) && validCoord(p.lon, 180)) return `${p.lat},${p.lon}`;
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const raw of [p.name, p.place, p.state, p.country]) {
    const v = (raw ?? "").trim();
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    parts.push(v);
    // a name like "Vishalakshi Temple, Varanasi" already carries its town
    for (const seg of v.split(",")) seen.add(seg.trim().toLowerCase());
  }
  if (!parts.length || !(p.name ?? "").trim()) throw new Error("directions need a name or coordinates");
  return parts.join(", ");
}

/** Google Maps directions to this place, from wherever the user is. */
export function directionsUrl(p: MapsPlace): string {
  // encodeURIComponent turns spaces into %20 and commas into %2C, as Google asks
  return DIR + encodeURIComponent(destinationFor(p));
}

/** Open directions in a new tab; in the Android/iOS shells another host opens in the Maps app or browser. */
export function openDirections(p: MapsPlace): string {
  const url = directionsUrl(p);
  if (typeof window !== "undefined") window.open(url, "_blank");
  return url;
}
