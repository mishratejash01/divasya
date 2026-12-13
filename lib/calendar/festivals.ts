// The festival list for the calendar, read from the catalog table on the server.
// Kept in-module for ten minutes (the table changes a few times a year); a
// Supabase outage returns the last good copy, or none, and never fails a month.
import { supabaseAdmin } from "../supabase";
import type { FestivalRow } from "./month";

const TTL_MS = 10 * 60 * 1000;
let cache: { at: number; rows: FestivalRow[] } | null = null;

export async function loadFestivals(): Promise<FestivalRow[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  try {
    const { data, error } = await supabaseAdmin()
      .from("festivals")
      .select("id,name,date,about,muhurat")
      .order("date");
    if (error || !data) throw error ?? new Error("no rows");
    const rows: FestivalRow[] = data
      .filter((r) => typeof r.date === "string" && typeof r.name === "string")
      .map((r) => ({ id: String(r.id), name: r.name, date: r.date.slice(0, 10), about: r.about ?? null, muhurat: r.muhurat ?? null }));
    cache = { at: Date.now(), rows };
    return rows;
  } catch {
    return cache?.rows ?? [];
  }
}

/** Rows dated in [from, to] (inclusive ISO dates). */
export const festivalsBetween = (rows: FestivalRow[], from: string, to: string) =>
  rows.filter((r) => r.date >= from && r.date <= to);
