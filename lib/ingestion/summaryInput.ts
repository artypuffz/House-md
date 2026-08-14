// Builds a SummaryInput from stored article + source metadata, shared by
// the ingestion pipeline (fresh articles) and the regenerate-summary
// tooling (existing articles, no re-fetch needed).

import type { SummaryInput } from "@/lib/summary/types";
import { detectBlinded, detectControlled, detectMulticenter, detectMultinational } from "@/lib/classification";
import type { PubmedArticleRecord } from "@/lib/sources/pubmed";

export function buildSummaryInputFromPubmedRecord(params: {
  record: PubmedArticleRecord;
  journalTier: "A" | "B" | "UNRANKED";
  articleType: string;
  sampleSize?: number;
}): SummaryInput {
  const { record, journalTier, articleType, sampleSize } = params;
  const combinedText = `${record.title} ${record.abstract ?? ""}`;

  return {
    pmid: record.pmid,
    doi: record.doi,
    title: record.title,
    abstract: record.abstract,
    abstractStructured: record.abstractStructured,
    journal: record.journal,
    journalTier,
    articleType,
    meshTerms: record.meshTerms,
    publicationTypes: record.publicationTypes,
    sampleSize,
    isRandomized: articleType.startsWith("RCT"),
    isControlled: detectControlled(combinedText),
    isMulticenter: detectMulticenter(record.publicationTypes, combinedText),
    isMultinational: detectMultinational(combinedText),
    isBlinded: detectBlinded(combinedText),
  };
}

interface StoredArticleForSummary {
  title: string;
  journal: string;
  journalTier: string;
  articleType: string;
  abstract: string | null;
  abstractStructuredJson: string | null;
  sampleSize: number | null;
}

export function buildSummaryInputFromStoredArticle(
  article: StoredArticleForSummary,
  pubmedRaw: { pmid?: string; doi?: string; meshTerms?: string[]; publicationTypes?: string[] } | undefined
): SummaryInput {
  const combinedText = `${article.title} ${article.abstract ?? ""}`;
  const abstractStructured = article.abstractStructuredJson
    ? (JSON.parse(article.abstractStructuredJson) as { label: string; text: string }[])
    : undefined;
  const publicationTypes = pubmedRaw?.publicationTypes ?? [];

  return {
    pmid: pubmedRaw?.pmid,
    doi: pubmedRaw?.doi,
    title: article.title,
    abstract: article.abstract ?? undefined,
    abstractStructured,
    journal: article.journal,
    journalTier: (article.journalTier as "A" | "B" | "UNRANKED") ?? "UNRANKED",
    articleType: article.articleType,
    meshTerms: pubmedRaw?.meshTerms ?? [],
    publicationTypes,
    sampleSize: article.sampleSize ?? undefined,
    isRandomized: article.articleType.startsWith("RCT"),
    isControlled: detectControlled(combinedText),
    isMulticenter: detectMulticenter(publicationTypes, combinedText),
    isMultinational: detectMultinational(combinedText),
    isBlinded: detectBlinded(combinedText),
  };
}
