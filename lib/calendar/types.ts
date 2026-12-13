// ============================================================================
//  DIVASYA · Calendar — shared shapes (client-safe: no server imports here)
//  Every instant crosses the wire as an ISO string; the screen formats it in
//  the calendar's own time zone so a day reads the same wherever it is opened.
// ============================================================================

export type RegionalSystem =
  | "north" | "gujarati" | "marathi" | "telugu" | "kannada" | "tamil" | "malayalam";

export const SYSTEMS: { id: RegionalSystem; label: string; hint: string }[] = [
  { id: "north", label: "North Indian", hint: "Purnimanta months, Vikram Samvat" },
  { id: "gujarati", label: "Gujarati", hint: "Amanta months, Vikram Samvat from Kartika" },
  { id: "marathi", label: "Marathi", hint: "Amanta months, Shalivahana Shaka" },
  { id: "telugu", label: "Telugu", hint: "Amanta months, Shaka" },
  { id: "kannada", label: "Kannada", hint: "Amanta months, Shaka" },
  { id: "tamil", label: "Tamil", hint: "Solar months from Chithirai" },
  { id: "malayalam", label: "Malayalam", hint: "Solar months from Chingam, Kollam era" },
];

export const isSystem = (s: unknown): s is RegionalSystem =>
  typeof s === "string" && SYSTEMS.some((x) => x.id === s);

export type ObservanceId =
  | "ekadashi" | "pradosh" | "purnima" | "amavasya"
  | "sankashti" | "vinayaka" | "shivaratri" | "kalashtami";

/** Display label and the day-choosing rule of each observance. Kept here (not
 *  in the server rules) so the screen renders these exact literals and the
 *  translator's dictionaries pick them up. */
export const OBSERVANCE_INFO: Record<ObservanceId, { label: string; rule: string }> = {
  ekadashi: {
    label: "Ekadashi",
    rule: "Kept on the day Ekadashi is current at sunrise. If it is current at two sunrises and Dashami was still running at the first dawn, the second day. If it touches no sunrise, the day it begins.",
  },
  pradosh: {
    label: "Pradosh Vrat",
    rule: "Kept on the evening when Trayodashi covers the most of pradosh kaal, the first fifth of the night after sunset.",
  },
  purnima: { label: "Purnima", rule: "The day Purnima is current at sunrise." },
  amavasya: { label: "Amavasya", rule: "The day Amavasya is current at sunrise." },
  sankashti: {
    label: "Sankashti Chaturthi",
    rule: "Kept on the day Krishna Chaturthi is current at moonrise. The fast ends on sighting the moon.",
  },
  vinayaka: {
    label: "Vinayaka Chaturthi",
    rule: "Kept on the day Shukla Chaturthi covers the most of madhyahna, the middle fifth of the daytime.",
  },
  shivaratri: {
    label: "Masik Shivaratri",
    rule: "Kept on the night Krishna Chaturdashi is current at nishita, the midnight muhurta.",
  },
  kalashtami: {
    label: "Kalashtami",
    rule: "Kept on the day Krishna Ashtami is current at sunrise if it lasts one ghati past pradosh that night, otherwise the day before.",
  },
};

export interface Span { start: string; end: string }

export interface TithiSpan extends Span { num: number; name: string; paksha: "shukla" | "krishna" }
export interface NamedSpan extends Span { index: number; name: string }

export interface CalObservance {
  id: ObservanceId;
  name: string;              // "Mokshada Ekadashi", "Soma Pradosh"…
  rule: string;              // how the day is chosen, in plain words
  /** "observed": the fast/puja is kept this day. "tithi": this is the tithi's own
   *  date but the observance is kept on `observedOn`. */
  on: "observed" | "tithi";
  observedOn: string;        // YYYY-MM-DD
  tithiDate: string;         // YYYY-MM-DD, the day the tithi is current at sunrise
  differs: boolean;
  tithi: TithiSpan;
  /** a second day some traditions keep (Vaishnava / Gauna Ekadashi) */
  alt?: { date: string; note: string };
}

export interface CalFestival { id: string; name: string; about: string | null; muhurat: string | null }

export interface RegionalDay {
  system: RegionalSystem;
  month: string;             // regional month name, "Adhika " prefixed when it is one
  day: number | null;        // day of the solar month (Tamil / Malayalam); null for lunar systems
  era: string;               // "Vikram Samvat", "Shaka", "Kollam"…
  year: number;
  samvatsara: string | null; // the 60-year cycle name where the tradition uses it
}

export interface CalDay {
  date: string;              // YYYY-MM-DD (civil, in tz)
  weekday: number;           // 0 = Sunday
  sunrise: string | null; sunset: string | null;
  moonrise: string | null; moonset: string | null;
  tithi: TithiSpan;          // prevailing at sunrise
  tithis: TithiSpan[];       // every tithi touching sunrise → next sunrise
  nakshatras: NamedSpan[];
  yogas: NamedSpan[];
  karanas: NamedSpan[];
  masa: { amanta: string; purnimanta: string; adhika: boolean };
  samvat: { vikram: number; shaka: number; samvatsara: string };
  regional: RegionalDay;
  observances: CalObservance[];
  festivals: CalFestival[];
}

export interface CalMonth {
  year: number; month: number;
  lat: number; lon: number; tz: string;
  system: RegionalSystem;
  precision: string;
  header: { months: string[]; era: string };
  days: CalDay[];
}

export interface SearchHit {
  date: string;              // the day it is kept
  weekday: number;
  name: string;
  kind: "observance" | "festival";
  id: string;
  rule: string | null;
  tithiDate: string | null;
  differs: boolean;
  tithi: TithiSpan | null;
  regionalMonth: string | null;
}
