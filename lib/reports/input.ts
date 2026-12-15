// ============================================================================
//  DIVASYA · Reports — birth details from a request body
//  One validator for the matching API and both report APIs, so the JSON and
//  the PDF can never be computed from differently-cleaned input. Errors are
//  codes; the screen holds the sentences (they have to be translatable).
// ============================================================================

export interface BirthInput {
  name: string;
  dob: string;          // YYYY-MM-DD
  tob: string | null;   // HH:MM, null when the time is not known
  place: string;
}

export type BirthError = "invalid_body" | "invalid_name" | "invalid_dob" | "invalid_tob" | "place_required";
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: BirthError };

const MAX_NAME = 60;
const MAX_PLACE = 120;
const MIN_YEAR = 1900;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const str = (x: unknown) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ") : "");

function validDob(dob: string, now: Date): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  // round-trip catches 30 February and month 13
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return false;
  // a day of slack for time zones ahead of UTC
  return y >= MIN_YEAR && date.getTime() <= now.getTime() + 86400000;
}

export function parseBirthInput(raw: unknown, now: Date = new Date()): Parsed<BirthInput> {
  if (!isObj(raw)) return { ok: false, error: "invalid_body" };
  if (raw.name != null && typeof raw.name !== "string") return { ok: false, error: "invalid_name" };
  const name = str(raw.name);
  if (name.length > MAX_NAME) return { ok: false, error: "invalid_name" };
  const dob = str(raw.dob);
  if (!validDob(dob, now)) return { ok: false, error: "invalid_dob" };
  let tob: string | null = null;
  if (raw.tob != null && raw.tob !== "") {
    tob = str(raw.tob);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(tob)) return { ok: false, error: "invalid_tob" };
  }
  const place = str(raw.place);
  if (place.length < 2 || place.length > MAX_PLACE) return { ok: false, error: "place_required" };
  return { ok: true, value: { name, dob, tob, place } };
}

export type Who = "groom" | "bride";
export type ParsedMatch =
  | { ok: true; value: { groom: BirthInput; bride: BirthInput } }
  | { ok: false; error: BirthError; who?: Who };

export function parseMatchInput(raw: unknown, now: Date = new Date()): ParsedMatch {
  if (!isObj(raw)) return { ok: false, error: "invalid_body" };
  const g = parseBirthInput(raw.groom, now);
  if (!g.ok) return { ok: false, error: g.error === "invalid_body" ? "invalid_dob" : g.error, who: "groom" };
  const b = parseBirthInput(raw.bride, now);
  if (!b.ok) return { ok: false, error: b.error === "invalid_body" ? "invalid_dob" : b.error, who: "bride" };
  return { ok: true, value: { groom: g.value, bride: b.value } };
}

/** "Divasya-Kundli-Aarav-Sharma.pdf": ASCII only, safe in a download header. */
export function reportFileName(kind: "Kundli" | "Matching", label: string): string {
  const slug = label
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "");
  return slug ? `Divasya-${kind}-${slug}.pdf` : `Divasya-${kind}.pdf`;
}
