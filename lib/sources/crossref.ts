// Crossref REST API client — used to enrich/validate PubMed metadata
// (canonical publisher, license, dates, update/retraction relations).
// Crossref supplements PubMed; it never overwrites higher-quality
// biomedical metadata already extracted from PubMed (see ingestion
// pipeline Stage 4 — Enrich).

import { createThrottle, fetchWithRetry } from "./http";

const CROSSREF_BASE = "https://api.crossref.org/works";

// Crossref's "polite pool" gives faster/more reliable service to
// requests that identify a contact email. No account/key needed.
const throttle = createThrottle(2, 300);

function contactParam(): string {
  const email = process.env.CROSSREF_CONTACT_EMAIL;
  return email ? `?mailto=${encodeURIComponent(email)}` : "";
}

export interface CrossrefWork {
  doi: string;
  publisher?: string;
  containerTitle?: string;
  type?: string;
  url?: string;
  license?: string;
  publishedOnlineIso?: string;
  publishedPrintIso?: string;
  isRetracted: boolean;
  updateNote?: string;
}

function datePartsToIso(dateParts: number[][] | undefined): string | undefined {
  const parts = dateParts?.[0];
  if (!parts || parts.length === 0) return undefined;
  const [y, m = 1, d = 1] = parts;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export async function fetchCrossrefWork(doi: string): Promise<CrossrefWork | null> {
  if (!doi) return null;
  const url = `${CROSSREF_BASE}/${encodeURIComponent(doi)}${contactParam()}`;
  try {
    const res = await throttle.run(() => fetchWithRetry(url, { retries: 2 }));
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const json = await res.json();
    const msg = json?.message;
    if (!msg) return null;

    const updates: { type: string; label?: string }[] = msg.updates ?? msg["update-to"] ?? [];
    const isRetracted =
      Array.isArray(msg.updates) &&
      msg.updates.some((u: { type?: string }) => (u.type ?? "").toLowerCase().includes("retract"));

    return {
      doi: (msg.DOI ?? doi).toLowerCase(),
      publisher: msg.publisher,
      containerTitle: Array.isArray(msg["container-title"]) ? msg["container-title"][0] : undefined,
      type: msg.type,
      url: msg.URL,
      license: Array.isArray(msg.license) && msg.license.length > 0 ? msg.license[0].URL : undefined,
      publishedOnlineIso: datePartsToIso(msg["published-online"]?.["date-parts"]),
      publishedPrintIso: datePartsToIso(msg["published-print"]?.["date-parts"] ?? msg.issued?.["date-parts"]),
      isRetracted,
      updateNote: updates.length > 0 ? updates.map((u) => u.label ?? u.type).join("; ") : undefined,
    };
  } catch {
    return null;
  }
}
