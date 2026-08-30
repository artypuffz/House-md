// PubMed / NCBI E-utilities client.
//
// Discovery strategy (see README "How article discovery works" and
// "Journal quality mode"), controlled by DISCOVERY_MODE:
//   - "journals_only" (default): ONLY articles published in the curated
//     Tier A/B journal list (lib/config/journals.ts) are discovered — a
//     deliberately strict quality bar the user chose over broader recall.
//   - "broad": Tier A/B journals OR high-value publication types (RCT,
//     meta-analysis, systematic review, practice guideline, ...) searched
//     across ALL of PubMed — higher recall, but lets in articles from
//     unranked journals.
// Both restricted to a recent date window.
//
// Respects NCBI usage guidelines: batched efetch calls, a shared
// throttle (higher rate when NCBI_API_KEY is set), retries with backoff.

import { XMLParser } from "fast-xml-parser";
import { JOURNALS } from "@/lib/config/journals";
import { createThrottle, fetchWithRetry, sleep } from "./http";

const EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

function baseParams(): Record<string, string> {
  const params: Record<string, string> = { tool: "medical-evidence-weekly" };
  const email = process.env.NCBI_EMAIL;
  if (email) params.email = email;
  const key = process.env.NCBI_API_KEY;
  if (key) params.api_key = key;
  return params;
}

// NCBI allows ~3 req/s without a key, ~10 req/s with one. We stay well
// under that.
const hasKey = !!process.env.NCBI_API_KEY;
const throttle = createThrottle(hasKey ? 3 : 1, hasKey ? 120 : 350);

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: true,
  trimValues: true,
});

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function textOf(node: unknown): string {
  if (node === undefined || node === null) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (typeof node === "object" && "#text" in (node as Record<string, unknown>)) {
    return String((node as Record<string, unknown>)["#text"] ?? "");
  }
  return "";
}

function buildJournalClause(): string {
  const names = new Set<string>();
  for (const j of JOURNALS) {
    names.add(j.canonicalName);
    for (const a of j.aliases) names.add(a);
  }
  return Array.from(names)
    .map((n) => `"${n}"[ta]`)
    .join(" OR ");
}

const HIGH_VALUE_PUBTYPE_CLAUSE =
  '("randomized controlled trial"[pt] OR "meta-analysis"[pt] OR "systematic review"[pt] OR "practice guideline"[pt] OR "guideline"[pt] OR "multicenter study"[pt] OR "clinical trial, phase iii"[pt] OR "clinical trial, phase ii"[pt] OR "observational study"[pt])';

export type DiscoveryMode = "journals_only" | "broad";

export function getDiscoveryMode(): DiscoveryMode {
  return process.env.DISCOVERY_MODE === "broad" ? "broad" : "journals_only";
}

export function buildDiscoveryTerm(): string {
  const journalClause = buildJournalClause();
  const coreClause =
    getDiscoveryMode() === "broad" ? `(${journalClause}) OR ${HIGH_VALUE_PUBTYPE_CLAUSE}` : `(${journalClause})`;
  return `(${coreClause}) AND English[la] AND hasabstract[text]`;
}

export interface PubmedSearchResult {
  pmids: string[];
  count: number;
}

export async function esearch(params: {
  term: string;
  mindate: string; // YYYY/MM/DD
  maxdate: string; // YYYY/MM/DD
  retmax?: number;
  retstart?: number;
}): Promise<PubmedSearchResult> {
  const { term, mindate, maxdate, retmax = 300, retstart = 0 } = params;

  // POST, not GET: with the curated journal list (~150 quoted journal-name
  // terms OR'd together), the search term alone can run to several
  // thousand characters — long enough to trip a 414 "URI Too Long" as a
  // GET query string. NCBI's own E-utilities docs recommend POST for
  // exactly this case.
  const body = new URLSearchParams({
    db: "pubmed",
    retmode: "json",
    term,
    datetype: "edat",
    mindate,
    maxdate,
    retmax: String(retmax),
    retstart: String(retstart),
    ...baseParams(),
  });

  const res = await throttle.run(() =>
    fetchWithRetry(`${EUTILS_BASE}/esearch.fcgi`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    })
  );
  if (!res.ok) throw new Error(`ESearch failed: ${res.status}`);
  const json = await res.json();
  const idlist: string[] = json?.esearchresult?.idlist ?? [];
  const count = Number(json?.esearchresult?.count ?? idlist.length);
  return { pmids: idlist, count };
}

export interface PubmedArticleRecord {
  pmid: string;
  doi?: string;
  pmcid?: string;
  title: string;
  abstract?: string;
  abstractStructured?: { label: string; text: string }[];
  journal: string;
  journalAbbrev?: string;
  language?: string;
  authors: { fullName: string; isCollective?: boolean }[];
  publicationTypes: string[];
  meshTerms: string[];
  electronicPublicationDate?: string; // ISO yyyy-mm-dd
  printPublicationDate?: string;
  pubmedIndexDate?: string;
  rawIssueDate?: string;
}

function extractDoi(article: Record<string, unknown>, pubmedData: Record<string, unknown>): string | undefined {
  const eLocations = toArray(
    (article?.ELocationID as unknown) as Record<string, unknown> | Record<string, unknown>[]
  );
  for (const e of eLocations) {
    if (e && (e as Record<string, unknown>)["@_EIdType"] === "doi") {
      return textOf(e).trim();
    }
  }
  const articleIds = toArray(
    ((pubmedData?.ArticleIdList as Record<string, unknown>)?.ArticleId as unknown) as
      | Record<string, unknown>
      | Record<string, unknown>[]
  );
  for (const id of articleIds) {
    if (id && (id as Record<string, unknown>)["@_IdType"] === "doi") {
      return textOf(id).trim();
    }
  }
  return undefined;
}

function extractPmcid(pubmedData: Record<string, unknown>): string | undefined {
  const articleIds = toArray(
    ((pubmedData?.ArticleIdList as Record<string, unknown>)?.ArticleId as unknown) as
      | Record<string, unknown>
      | Record<string, unknown>[]
  );
  for (const id of articleIds) {
    if (id && (id as Record<string, unknown>)["@_IdType"] === "pmc") {
      return textOf(id).trim();
    }
  }
  return undefined;
}

function pubDateToIso(pubDate: Record<string, unknown> | undefined): string | undefined {
  if (!pubDate) return undefined;
  const year = textOf(pubDate.Year);
  if (!year) {
    const medlineDate = textOf(pubDate.MedlineDate);
    const match = medlineDate.match(/\d{4}/);
    if (match) return `${match[0]}-01-01`;
    return undefined;
  }
  const monthRaw = textOf(pubDate.Month) || "01";
  const day = textOf(pubDate.Day) || "01";
  const month = monthNameToNumber(monthRaw);
  return `${year}-${month}-${day.padStart(2, "0")}`;
}

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

function monthNameToNumber(m: string): string {
  if (/^\d+$/.test(m)) return m.padStart(2, "0");
  const key = m.slice(0, 3).toLowerCase();
  return MONTHS[key] ?? "01";
}

export function parsePubmedArticleXmlNode(node: Record<string, unknown>): PubmedArticleRecord | null {
  try {
    const medline = node.MedlineCitation as Record<string, unknown>;
    const pubmedData = (node.PubmedData ?? {}) as Record<string, unknown>;
    const pmid = textOf(medline.PMID);
    const article = medline.Article as Record<string, unknown>;
    const title = textOf(article.ArticleTitle) || "(başlık alınamadı)";

    // Abstract — may be structured with Label attributes
    let abstract: string | undefined;
    let abstractStructured: { label: string; text: string }[] | undefined;
    const abstractNode = article.Abstract as Record<string, unknown> | undefined;
    if (abstractNode) {
      const parts = toArray(abstractNode.AbstractText as unknown);
      const structured = parts
        .map((p) => {
          const rec = p as Record<string, unknown>;
          const label = typeof p === "object" && rec["@_Label"] ? String(rec["@_Label"]) : "";
          const text = textOf(p);
          return { label, text };
        })
        .filter((p) => p.text);
      if (structured.length > 0) {
        abstract = structured.map((p) => (p.label ? `${p.label}: ${p.text}` : p.text)).join("\n\n");
        if (structured.some((p) => p.label)) abstractStructured = structured;
      }
    }

    // Journal
    const journalNode = (article.Journal ?? {}) as Record<string, unknown>;
    const journal = textOf(journalNode.Title) || textOf(journalNode.ISOAbbreviation) || "Bilinmeyen dergi";
    const journalAbbrev = textOf(journalNode.ISOAbbreviation) || undefined;
    const issue = (journalNode.JournalIssue ?? {}) as Record<string, unknown>;
    const printPublicationDate = pubDateToIso(issue.PubDate as Record<string, unknown>);

    // Electronic pub date (ArticleDate) if present
    const articleDates = toArray(article.ArticleDate as unknown) as Record<string, unknown>[];
    const electronicPublicationDate = articleDates.length > 0 ? pubDateToIso(articleDates[0]) : undefined;

    // Authors
    const authorList = toArray(
      ((article.AuthorList as Record<string, unknown>)?.Author as unknown) as
        | Record<string, unknown>
        | Record<string, unknown>[]
    );
    const authors = authorList.map((a) => {
      const rec = a as Record<string, unknown>;
      const collective = textOf(rec.CollectiveName);
      if (collective) return { fullName: collective, isCollective: true };
      const last = textOf(rec.LastName);
      const fore = textOf(rec.ForeName) || textOf(rec.Initials);
      const fullName = [fore, last].filter(Boolean).join(" ").trim() || last || "Bilinmeyen yazar";
      return { fullName };
    });

    // Publication types
    const pubTypes = toArray(
      ((article.PublicationTypeList as Record<string, unknown>)?.PublicationType as unknown) as
        | Record<string, unknown>
        | Record<string, unknown>[]
        | string
        | string[]
    );
    const publicationTypes = pubTypes.map((p) => textOf(p)).filter(Boolean);

    // MeSH terms
    const meshHeadings = toArray(
      ((medline.MeshHeadingList as Record<string, unknown>)?.MeshHeading as unknown) as
        | Record<string, unknown>
        | Record<string, unknown>[]
    );
    const meshTerms = meshHeadings
      .map((m) => textOf((m as Record<string, unknown>).DescriptorName))
      .filter(Boolean);

    const doi = extractDoi(article, pubmedData);
    const pmcid = extractPmcid(pubmedData);
    const language = textOf(article.Language) || undefined;

    // PubMed indexing date from History
    const historyDates = toArray(
      ((pubmedData.History as Record<string, unknown>)?.PubMedPubDate as unknown) as
        | Record<string, unknown>
        | Record<string, unknown>[]
    );
    const pubmedHistoryEntry = historyDates.find(
      (d) => (d as Record<string, unknown>)["@_PubStatus"] === "pubmed"
    );
    const pubmedIndexDate = pubmedHistoryEntry ? pubDateToIso(pubmedHistoryEntry) : undefined;

    if (!pmid) return null;

    return {
      pmid,
      doi: doi ? doi.toLowerCase() : undefined,
      pmcid,
      title,
      abstract,
      abstractStructured,
      journal,
      journalAbbrev,
      language,
      authors,
      publicationTypes,
      meshTerms,
      electronicPublicationDate,
      printPublicationDate,
      pubmedIndexDate,
    };
  } catch {
    return null;
  }
}

/** Parses a raw PubMed efetch XML document (PubmedArticleSet) into records. */
export function parsePubmedXmlDocument(xml: string): PubmedArticleRecord[] {
  const parsed = xmlParser.parse(xml);
  const articles = toArray(parsed?.PubmedArticleSet?.PubmedArticle);
  const results: PubmedArticleRecord[] = [];
  for (const a of articles) {
    const rec = parsePubmedArticleXmlNode(a as Record<string, unknown>);
    if (rec) results.push(rec);
  }
  return results;
}

export async function efetchArticles(pmids: string[]): Promise<PubmedArticleRecord[]> {
  if (pmids.length === 0) return [];
  const results: PubmedArticleRecord[] = [];
  const batchSize = 150;

  for (let i = 0; i < pmids.length; i += batchSize) {
    const batch = pmids.slice(i, i + batchSize);
    // POST for the same reason as esearch — a 150-PMID batch can push the
    // URL past safe GET length on some proxies.
    const body = new URLSearchParams({
      db: "pubmed",
      rettype: "abstract",
      retmode: "xml",
      id: batch.join(","),
      ...baseParams(),
    });

    const res = await throttle.run(() =>
      fetchWithRetry(`${EUTILS_BASE}/efetch.fcgi`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        timeoutMs: 30000,
      })
    );
    if (!res.ok) {
      // Skip this batch on persistent failure; ingestion pipeline logs it.
      continue;
    }
    const xml = await res.text();
    results.push(...parsePubmedXmlDocument(xml));
    if (i + batchSize < pmids.length) await sleep(150);
  }
  return results;
}

export function pubmedUrlForPmid(pmid: string): string {
  return `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
}
