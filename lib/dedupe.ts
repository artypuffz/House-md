// Deduplication logic (build brief §36): PMID → DOI → normalized title +
// journal, in that priority order. Pure function so it's independently
// testable; the ingestion pipeline wires it to real DB lookups.

import { normalizeDoi, normalizeTitle } from "./normalize/doi";

export interface DedupeCandidate {
  pmid?: string;
  doi?: string;
  title: string;
  journal: string;
}

export interface ExistingArticleLite {
  id: string;
  pmid?: string | null;
  doi?: string | null;
  title: string;
  journal: string;
}

export function findDuplicate(
  candidate: DedupeCandidate,
  existing: ExistingArticleLite[]
): ExistingArticleLite | undefined {
  const candidateDoi = normalizeDoi(candidate.doi);

  if (candidate.pmid) {
    const byPmid = existing.find((e) => e.pmid && e.pmid === candidate.pmid);
    if (byPmid) return byPmid;
  }

  if (candidateDoi) {
    const byDoi = existing.find((e) => e.doi && normalizeDoi(e.doi) === candidateDoi);
    if (byDoi) return byDoi;
  }

  const candidateTitle = normalizeTitle(candidate.title);
  const candidateJournal = candidate.journal.trim().toLowerCase();
  const byTitle = existing.find(
    (e) =>
      normalizeTitle(e.title) === candidateTitle &&
      e.journal.trim().toLowerCase() === candidateJournal
  );
  return byTitle;
}
