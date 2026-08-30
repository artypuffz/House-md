// Europe PMC client — used only for open-access status, PMCID, legitimate
// full-text links, and (for articles Europe PMC's own OA subset already
// licenses for redistribution) full-text content via their official
// fullTextXML endpoint. This is NOT scraping a publisher site or bypassing
// a paywall — it's Europe PMC serving content it is itself licensed to
// redistribute (e.g. CC-BY). Full text is fetched fresh for summarization
// and never persisted to the database (see build brief §53) — only the
// PMCID/URL are stored; re-fetch on demand (ingestion, regenerate-summary).

import { XMLParser } from "fast-xml-parser";
import { createThrottle, fetchWithRetry } from "./http";

const EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const EPMC_FULLTEXT_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest";

const throttle = createThrottle(3, 150);
// Full-text XML documents are larger and slower to parse than search
// results — a bit more conservative to stay polite.
const fullTextThrottle = createThrottle(2, 300);

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
});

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

export interface OpenAccessFullText {
  rawText: string; // capped, plain-text concatenation of the article body — for LLM providers
  sections: { label: string; text: string }[]; // for label-based deterministic extraction
  fundingStatement?: string; // from JATS <funding-group> — see lib/fundingClassification.ts
}

// Cap the raw text blob so free-tier LLM prompts stay within a sane token
// budget. This is skimming-length, not the whole paper — good enough to
// meaningfully outperform abstract-only summarization without blowing a
// free model's context window.
const MAX_RAW_TEXT_CHARS = 14000;

function textOfDeep(node: unknown): string {
  if (node === undefined || node === null) return "";
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOfDeep).join(" ");
  if (typeof node === "object") {
    return Object.entries(node as Record<string, unknown>)
      .filter(([key]) => !key.startsWith("@_"))
      .map(([, value]) => textOfDeep(value))
      .join(" ");
  }
  return "";
}

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

interface JatsSecNode {
  title?: unknown;
  p?: unknown;
  sec?: JatsSecNode | JatsSecNode[];
}

/** Recursively walks JATS <sec> nodes into a flat list of {label, text}. */
function extractJatsSections(secNodes: JatsSecNode[]): { label: string; text: string }[] {
  const out: { label: string; text: string }[] = [];
  for (const sec of secNodes) {
    const label = textOfDeep(sec.title).trim();
    const paragraphs = toArray(sec.p as unknown);
    const text = paragraphs.map(textOfDeep).join(" ").replace(/\s+/g, " ").trim();
    if (label && text) out.push({ label, text });
    const nested = toArray(sec.sec as unknown) as JatsSecNode[];
    if (nested.length > 0) out.push(...extractJatsSections(nested));
  }
  return out;
}

/**
 * Extracts JATS <funding-group>/<award-group>/<funding-source> text from
 * the article's front matter — the structured, reliable source for who
 * funded the study (much more trustworthy than regex-scanning prose).
 */
function extractFundingStatement(articleNode: Record<string, unknown> | undefined): string | undefined {
  const fundingGroup = (
    (articleNode?.front as Record<string, unknown>)?.["article-meta"] as Record<string, unknown>
  )?.["funding-group"];
  if (!fundingGroup) return undefined;

  const awardGroups = toArray(fundingGroup as Record<string, unknown> | Record<string, unknown>[]);
  const sources = new Set<string>();
  for (const group of awardGroups) {
    const awardGroupNodes = toArray((group as Record<string, unknown>)["award-group"] as unknown);
    const nodesToScan = awardGroupNodes.length > 0 ? awardGroupNodes : [group];
    for (const node of nodesToScan) {
      const fundingSources = toArray((node as Record<string, unknown>)["funding-source"] as unknown);
      for (const fs of fundingSources) {
        const text = textOfDeep(fs).trim();
        if (text) sources.add(text);
      }
    }
  }
  return sources.size > 0 ? Array.from(sources).join("; ") : undefined;
}

/**
 * Fetches and parses an open-access article's full text from Europe PMC's
 * fullTextXML endpoint (JATS format). Returns undefined if the article
 * isn't actually available there (e.g. OA flag set but full text not yet
 * indexed) — callers should fall back to abstract-only summarization.
 */
export async function fetchEuropePmcFullText(pmcid: string): Promise<OpenAccessFullText | undefined> {
  if (!pmcid) return undefined;
  const url = `${EPMC_FULLTEXT_BASE}/${encodeURIComponent(pmcid)}/fullTextXML`;
  try {
    const res = await fullTextThrottle.run(() => fetchWithRetry(url, { retries: 1, timeoutMs: 20000 }));
    if (!res.ok) return undefined;
    const xml = await res.text();
    const parsed = xmlParser.parse(xml);
    const body = parsed?.article?.body;
    if (!body) return undefined;

    const topLevelSecs = toArray(body.sec as unknown) as JatsSecNode[];
    const sections = extractJatsSections(topLevelSecs);
    if (sections.length === 0) return undefined;

    let rawText = sections.map((s) => `${s.label}: ${s.text}`).join("\n\n");
    if (rawText.length > MAX_RAW_TEXT_CHARS) {
      rawText = rawText.slice(0, MAX_RAW_TEXT_CHARS);
    }

    const fundingStatement = extractFundingStatement(parsed?.article as Record<string, unknown> | undefined);

    return { rawText, sections, fundingStatement };
  } catch {
    return undefined;
  }
}
