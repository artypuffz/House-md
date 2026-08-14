// Many-to-many specialty tagging (build brief §9). A paper may match
// multiple specialties — MeSH terms are the primary signal, keyword
// matches against title/abstract are a fallback, and the source journal's
// configured default specialties are always included.

import { SPECIALTIES } from "./config/specialties";
import { findJournalConfig } from "./config/journals";

export function classifySpecialties(params: {
  meshTerms: string[];
  title: string;
  abstract?: string;
  journal: string;
}): string[] {
  const { meshTerms, title, abstract, journal } = params;
  const meshLower = meshTerms.map((m) => m.toLowerCase());
  const combinedText = `${title} ${abstract ?? ""}`.toLowerCase();

  const matched = new Set<string>();

  for (const spec of SPECIALTIES) {
    const meshHit = spec.meshTerms.some((term) =>
      meshLower.some((m) => m.includes(term.toLowerCase()))
    );
    if (meshHit) {
      matched.add(spec.slug);
      continue;
    }
    const keywordHit = spec.keywords.some((kw) => combinedText.includes(kw.toLowerCase()));
    if (keywordHit) matched.add(spec.slug);
  }

  const journalConfig = findJournalConfig(journal);
  if (journalConfig) {
    for (const slug of journalConfig.specialtySlugs) matched.add(slug);
  }

  return Array.from(matched);
}
