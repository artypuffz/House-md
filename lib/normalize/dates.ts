// Publication date normalization (build brief §7).
//
// Prefers the earliest reliable OFFICIAL publication date — usually the
// electronic/online-first date — over PubMed's indexing date or a later
// print/issue date, so an article does not appear "new" again once it
// receives a print issue date.

export interface RawDates {
  electronicPublicationDate?: string; // ISO yyyy-mm-dd
  printPublicationDate?: string;
  pubmedIndexDate?: string;
  crossrefPublishedOnline?: string;
  crossrefPublishedPrint?: string;
}

function parseIso(d?: string): Date | undefined {
  if (!d) return undefined;
  const parsed = new Date(d + "T00:00:00Z");
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/**
 * Chooses the canonical publication date using the earliest reliable
 * official date available, in priority order:
 *   1. electronic pub date (PubMed ArticleDate) — usually the true
 *      online-first date
 *   2. Crossref published-online
 *   3. print/issue publication date
 *   4. Crossref published-print
 *   5. PubMed indexing date (last resort — this is an indexing artifact,
 *      not a publication date, but better than nothing)
 */
export function computeCanonicalPublicationDate(raw: RawDates): Date {
  const candidates = [
    parseIso(raw.electronicPublicationDate),
    parseIso(raw.crossrefPublishedOnline),
    parseIso(raw.printPublicationDate),
    parseIso(raw.crossrefPublishedPrint),
    parseIso(raw.pubmedIndexDate),
  ].filter((d): d is Date => d !== undefined);

  if (candidates.length === 0) {
    throw new Error("No usable publication date found in raw metadata");
  }

  return candidates.reduce((earliest, d) => (d < earliest ? d : earliest));
}

/** Monday (UTC) of the ISO week containing `date`. Stable archive bucket. */
export function isoWeekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = (day === 0 ? -6 : 1) - day; // shift to Monday
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export function isoWeekLabel(weekStart: Date): string {
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const fmt = (d: Date, withMonth: boolean) => {
    const day = d.getUTCDate();
    const month = d.toLocaleDateString("tr-TR", { month: "long", timeZone: "UTC" });
    return withMonth ? `${day} ${month}` : `${day}`;
  };
  const sameMonth = weekStart.getUTCMonth() === weekEnd.getUTCMonth();
  const year = weekEnd.getUTCFullYear();
  if (sameMonth) {
    return `${fmt(weekStart, false)}–${fmt(weekEnd, true)} ${year}`;
  }
  return `${fmt(weekStart, true)} – ${fmt(weekEnd, true)} ${year}`;
}
