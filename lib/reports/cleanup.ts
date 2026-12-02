// ============================================================================
//  DIVASYA · Reports — keep the private bucket small
//  A report's signed link lives one hour, so a stored PDF has no use after
//  that. Every new report clears its folder's PDFs older than a day (the day
//  of slack covers a link opened late in its hour).
// ============================================================================

export const REPORT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface StoredObject { name: string; created_at?: string | null }

/** Paths ("folder/name.pdf") of PDFs in a folder listing older than maxAgeMs. */
export function staleReportPaths(
  folder: string,
  objects: StoredObject[],
  now: number,
  maxAgeMs: number = REPORT_MAX_AGE_MS
): string[] {
  return objects
    .filter((o) => o.name.endsWith(".pdf") && !!o.created_at)
    .filter((o) => {
      const t = Date.parse(o.created_at as string);
      return Number.isFinite(t) && now - t > maxAgeMs;
    })
    .map((o) => `${folder}/${o.name}`);
}
