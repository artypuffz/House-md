// Builds a SummaryInput from stored article + source metadata, shared by
// the ingestion pipeline (fresh articles) and the regenerate-summary
// tooling (existing articles, no re-fetch needed).

import type { SummaryInput } from "@/lib/summary/types";
import { detectBlinded, detectControlled, detectMulticenter, detectMultinational } from "@/lib/classification";
import type { PubmedArticleRecord } from "@/lib/sources/pubmed";
import type { OpenAccessFullText } from "@/lib/sources/europepmc";
import type { OutcomeType } from "@/lib/outcomeClassification";
import type { FundingClassification } from "@/lib/fundingClassification";

/**
 * Merges open-access full-text sections (from Europe PMC's JATS full text)
 * after the abstract's own labeled sections, so label-based lookups
 * (lib/summary/deterministicProvider.ts) still prefer the abstract's own
 * crisp Conclusion first, but pick up sections the abstract never had
 * (e.g. a real "Limitations" subsection) from the full text.
 */
function mergeAbstractAndFullTextSections(
  abstractStructured: { label: string; text: string }[] | undefined,
  fullText: OpenAccessFullText | undefined
): { label: string; text: string }[] | undefined {
  if (!fullText) return abstractStructured;
  const merged = [...(abstractStructured ?? []), ...fullText.sections];
  return merged.length > 0 ? merged : undefined;
}

// EBM appraisal facts, pre-computed by the pipeline (or read back off the
// stored Article row for regeneration) — see lib/outcomeClassification.ts,
// lib/fundingClassification.ts, lib/statistics.ts, and
// detectEarlyStopping() in lib/classification.ts.
export interface EbmFacts {
  outcomeType?: OutcomeType;
  wasStoppedEarly?: boolean;
  stoppedEarlyReason?: "EFFICACY" | "FUTILITY" | "SAFETY" | "UNSPECIFIED";
  arrNnt?: {
    treatmentRatePercent: number;
    controlRatePercent: number;
    arrPercentPoints: number;
    nnt: number;
    direction: "BENEFIT" | "HARM";
  };
  fundingClassification?: FundingClassification;
  fundingRawText?: string;
}

export function buildSummaryInputFromPubmedRecord(params: {
  record: PubmedArticleRecord;
  journalTier: "A" | "B" | "UNRANKED";
  articleType: string;
  sampleSize?: number;
  fullText?: OpenAccessFullText;
  ebmFacts?: EbmFacts;
}): SummaryInput {
  const { record, journalTier, articleType, sampleSize, fullText, ebmFacts } = params;
  const combinedText = `${record.title} ${record.abstract ?? ""}`;

  return {
    pmid: record.pmid,
    doi: record.doi,
    title: record.title,
    abstract: record.abstract,
    abstractStructured: mergeAbstractAndFullTextSections(record.abstractStructured, fullText),
    openAccessFullText: fullText?.rawText,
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
    ...ebmFacts,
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

interface StoredArticleEbmFields {
  outcomeType: string;
  arrPercent: number | null;
  nntValue: number | null;
  nntDirection: string | null;
  nntTreatmentRate: number | null;
  nntControlRate: number | null;
  fundingClassification: string;
  fundingRawText: string | null;
  wasStoppedEarly: boolean;
  stoppedEarlyReason: string | null;
}

/**
 * Reconstructs EbmFacts from a stored Article row (computed once at
 * ingestion — see lib/ingestion/pipeline.ts). Used when regenerating a
 * summary so the AI/deterministic provider can still reference these
 * facts without recomputing them from scratch.
 */
export function ebmFactsFromArticle(article: StoredArticleEbmFields): EbmFacts {
  const hasNnt =
    article.nntValue !== null &&
    article.nntDirection !== null &&
    article.nntTreatmentRate !== null &&
    article.nntControlRate !== null &&
    article.arrPercent !== null;

  return {
    outcomeType: article.outcomeType as EbmFacts["outcomeType"],
    wasStoppedEarly: article.wasStoppedEarly,
    stoppedEarlyReason: (article.stoppedEarlyReason ?? undefined) as EbmFacts["stoppedEarlyReason"],
    arrNnt: hasNnt
      ? {
          treatmentRatePercent: article.nntTreatmentRate!,
          controlRatePercent: article.nntControlRate!,
          arrPercentPoints: article.arrPercent!,
          nnt: article.nntValue!,
          direction: article.nntDirection as "BENEFIT" | "HARM",
        }
      : undefined,
    fundingClassification: article.fundingClassification as EbmFacts["fundingClassification"],
    fundingRawText: article.fundingRawText ?? undefined,
  };
}

export function buildSummaryInputFromStoredArticle(
  article: StoredArticleForSummary,
  pubmedRaw: { pmid?: string; doi?: string; meshTerms?: string[]; publicationTypes?: string[] } | undefined,
  fullText?: OpenAccessFullText,
  ebmFacts?: EbmFacts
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
    abstractStructured: mergeAbstractAndFullTextSections(abstractStructured, fullText),
    openAccessFullText: fullText?.rawText,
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
    ...ebmFacts,
  };
}
