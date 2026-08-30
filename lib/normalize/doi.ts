// DOI normalization — used for deduplication and lookups.

export function normalizeDoi(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  let doi = raw.trim().toLowerCase();
  doi = doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
  doi = doi.replace(/^doi:\s*/, "");
  doi = doi.trim();
  if (!/^10\.\d{4,9}\/\S+$/.test(doi)) return doi || undefined;
  return doi;
}

export function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
