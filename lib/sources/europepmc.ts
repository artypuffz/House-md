// Europe PMC client — used only for open-access status, PMCID, and
// legitimate full-text links. Never used to scrape publisher content or
// bypass paywalls; when an article isn't open access we simply link out
// to the publisher/PubMed.

import { createThrottle, fetchWithRetry } from "./http";

const EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";

const throttle = createThrottle(3, 150);

export interface EuropePmcRecord {
  pmid?: string;
  pmcid?: string;
  isOpenAccess: boolean;
  openAccessUrl?: string;
}

export async function fetchEuropePmcByPmid(pmid: string): Promise<EuropePmcRecord | null> {
  if (!pmid) return null;
  const query = encodeURIComponent(`EXT_ID:${pmid} AND SRC:MED`);
  const url = `${EPMC_BASE}?query=${query}&format=json&resultType=core`;
  try {
    const res = await throttle.run(() => fetchWithRetry(url, { retries: 2 }));
    if (!res.ok) return null;
    const json = await res.json();
    const result = json?.resultList?.result?.[0];
    if (!result) return null;

    const isOpenAccess = result.isOpenAccess === "Y";
    let openAccessUrl: string | undefined;
    const fullTextUrls = result.fullTextUrlList?.fullTextUrl ?? [];
    if (isOpenAccess) {
      const preferred =
        fullTextUrls.find(
          (u: { availability?: string; documentStyle?: string }) =>
            u.availability === "Open access" && u.documentStyle === "html"
        ) ?? fullTextUrls.find((u: { availability?: string }) => u.availability === "Open access");
      openAccessUrl = preferred?.url;
    }

    return {
      pmid: result.pmid,
      pmcid: result.pmcid,
      isOpenAccess,
      openAccessUrl,
    };
  } catch {
    return null;
  }
}
