// Ingestion pipeline — orchestrates Stages 1-10 from the build brief:
// Discover -> Normalize -> Deduplicate -> Enrich -> Classify -> Score ->
// Filter -> Summarize -> Persist -> Surface.
//
// Design notes:
// - The "prepare" phase (enrich/classify/score/summarize) runs with
//   bounded concurrency (network-bound, safe to parallelize).
// - The "persist" phase runs SEQUENTIALLY to avoid SQLite write-lock
//   contention in local/dev deployments (Postgres would tolerate
//   concurrent writes fine, but sequential persistence is simple, safe
//   for both, and this only runs ~once/day at personal scale).
// - No stage failure aborts the whole run (build brief §40): failures are
//   caught per-article and logged to the IngestionRun record.

import pLimit from "p-limit";
import { prisma } from "@/lib/db";
import {
  esearch,
  efetchArticles,
  buildDiscoveryTerm,
  pubmedUrlForPmid,
  type PubmedArticleRecord,
} from "@/lib/sources/pubmed";
import { fetchCrossrefWork, type CrossrefWork } from "@/lib/sources/crossref";
import {
  fetchEuropePmcByPmid,
  fetchEuropePmcFullText,
  type EuropePmcRecord,
  type OpenAccessFullText,
} from "@/lib/sources/europepmc";
import { computeCanonicalPublicationDate, isoWeekStart } from "@/lib/normalize/dates";
import { normalizeDoi } from "@/lib/normalize/doi";
import { findDuplicate, type ExistingArticleLite } from "@/lib/dedupe";
import {
  classifyArticleType,
  extractSampleSize,
  detectMulticenter,
  detectMultinational,
  detectControlled,
  detectBlinded,
  detectEarlyStopping,
  type EarlyStoppingResult,
} from "@/lib/classification";
import { classifySpecialties } from "@/lib/specialtyClassifier";
import { computeImportance, derivePracticeImpact } from "@/lib/scoring";
import { classifyOutcomeType, type OutcomeType } from "@/lib/outcomeClassification";
import { classifyFunding, type FundingResult } from "@/lib/fundingClassification";
import { extractArrNnt, type ArrNntResult } from "@/lib/statistics";
import { findJournalConfig } from "@/lib/config/journals";
import { SPECIALTIES } from "@/lib/config/specialties";
import { getSummaryProvider, StructuredMedicalSummarySchema, type StructuredMedicalSummary } from "@/lib/summary";
import { buildSummaryInputFromPubmedRecord } from "./summaryInput";

// Rolling discovery window, in days. Wider than a strict "since last run"
// overlap so daily ingestion also catches delayed PubMed indexing;
// defaults to 7 (a full week) rather than the original 3 because
// "journals_only" discovery mode has no publication-type filter, so a
// short window combined with a curated (rather than all-of-PubMed)
// journal list produced too few visible articles per run. Configurable
// without a code change via DISCOVERY_DAYS_BACK.
const DAYS_BACK = Number(process.env.DISCOVERY_DAYS_BACK) || 7;
const MAX_CANDIDATES = 600;
const PREPARE_CONCURRENCY = 4;

export interface IngestionRunStats {
  runId: string;
  candidatesFound: number;
  parsed: number;
  duplicates: number;
  rejected: number;
  summariesGenerated: number;
  failures: number;
  errors: string[];
  status: "SUCCESS" | "PARTIAL" | "FAILED";
}

function formatEutilsDate(d: Date): string {
  return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(
    d.getUTCDate()
  ).padStart(2, "0")}`;
}

async function ensureSpecialtiesSeeded() {
  const count = await prisma.specialty.count();
  if (count > 0) return;
  await prisma.specialty.createMany({
    data: SPECIALTIES.map((s) => ({ slug: s.slug, name: s.name, nameEn: s.nameEn })),
  });
}

interface PreparedArticle {
  record: PubmedArticleRecord;
  crossref: CrossrefWork | null;
  europePmc: EuropePmcRecord | null;
  canonicalPublicationDate: Date;
  publicationWeekStart: Date;
  journalTier: "A" | "B" | "UNRANKED";
  articleType: string;
  classificationConfidence: number;
  specialtySlugs: string[];
  sampleSize?: number;
  isMulticenter: boolean;
  isMultinational: boolean;
  importanceScore: number;
  importanceLabel: string;
  scoringFactors: unknown;
  practiceImpact: string;
  practiceImpactReason: string;
  doi?: string;
  publisherUrl?: string;
  pubmedUrl: string;
  isOpenAccess: boolean;
  openAccessUrl?: string;
  status: string;
  statusNote?: string;
  summary: StructuredMedicalSummary | null;
  outcomeType: OutcomeType;
  arrNnt?: ArrNntResult;
  funding: FundingResult;
  earlyStopping: EarlyStoppingResult;
}

type PrepareResult =
  | { kind: "duplicate" }
  | { kind: "rejected"; reason: string }
  | { kind: "failed"; error: string }
  | { kind: "ready"; article: PreparedArticle };

async function discoverCandidates(): Promise<string[]> {
  const maxDate = new Date();
  const minDate = new Date();
  minDate.setUTCDate(minDate.getUTCDate() - DAYS_BACK);
  const term = buildDiscoveryTerm();

  const pmids: string[] = [];
  let retstart = 0;
  const batchSize = 300;
  while (pmids.length < MAX_CANDIDATES) {
    const { pmids: batch, count } = await esearch({
      term,
      mindate: formatEutilsDate(minDate),
      maxdate: formatEutilsDate(maxDate),
      retmax: batchSize,
      retstart,
    });
    pmids.push(...batch);
    retstart += batchSize;
    if (retstart >= count || batch.length === 0) break;
  }
  return Array.from(new Set(pmids)).slice(0, MAX_CANDIDATES);
}

export async function runIngestion(
  triggeredBy: "MANUAL" | "CRON" = "MANUAL"
): Promise<IngestionRunStats> {
  await ensureSpecialtiesSeeded();

  const run = await prisma.ingestionRun.create({ data: { triggeredBy } });
  const errors: string[] = [];
  let duplicates = 0;
  let rejected = 0;
  let failures = 0;
  let summariesGenerated = 0;
  let parsed = 0;

  try {
    const pmids = await discoverCandidates();
    const records = await efetchArticles(pmids);

    // Bulk-preload existing articles for cheap in-memory dedup checks.
    const dois = records.map((r) => normalizeDoi(r.doi)).filter((d): d is string => !!d);
    const journals = Array.from(new Set(records.map((r) => r.journal)));

    const [existingByPmid, existingByDoi, existingByJournal] = await Promise.all([
      prisma.article.findMany({
        where: { pmid: { in: records.map((r) => r.pmid) } },
        select: { id: true, pmid: true, doi: true, title: true, journal: true },
      }),
      dois.length > 0
        ? prisma.article.findMany({
            where: { doi: { in: dois } },
            select: { id: true, pmid: true, doi: true, title: true, journal: true },
          })
        : Promise.resolve([]),
      prisma.article.findMany({
        where: { journal: { in: journals } },
        select: { id: true, pmid: true, doi: true, title: true, journal: true },
      }),
    ]);

    const existingLite: ExistingArticleLite[] = [
      ...existingByPmid,
      ...existingByDoi,
      ...existingByJournal,
    ];

    const summaryProvider = getSummaryProvider();
    const limit = pLimit(PREPARE_CONCURRENCY);

    const prepared: PrepareResult[] = await Promise.all(
      records.map((record) =>
        limit(async (): Promise<PrepareResult> => {
          try {
            const dup = findDuplicate(
              { pmid: record.pmid, doi: record.doi, title: record.title, journal: record.journal },
              existingLite
            );
            if (dup) return { kind: "duplicate" };

            if (
              !record.title ||
              (!record.electronicPublicationDate &&
                !record.printPublicationDate &&
                !record.pubmedIndexDate)
            ) {
              return { kind: "rejected", reason: `PMID ${record.pmid}: missing title or usable date` };
            }

            const [crossref, europePmc] = await Promise.all([
              record.doi ? fetchCrossrefWork(record.doi) : Promise.resolve(null),
              fetchEuropePmcByPmid(record.pmid),
            ]);

            const canonicalPublicationDate = computeCanonicalPublicationDate({
              electronicPublicationDate: record.electronicPublicationDate,
              printPublicationDate: record.printPublicationDate,
              pubmedIndexDate: record.pubmedIndexDate,
              crossrefPublishedOnline: crossref?.publishedOnlineIso,
              crossrefPublishedPrint: crossref?.publishedPrintIso,
            });
            const publicationWeekStart = isoWeekStart(canonicalPublicationDate);

            const journalConfig = findJournalConfig(record.journal);
            const journalTier: "A" | "B" | "UNRANKED" = journalConfig?.tier ?? "UNRANKED";

            const { articleType, confidence } = classifyArticleType(
              record.publicationTypes,
              record.title,
              record.abstract
            );
            const specialtySlugs = classifySpecialties({
              meshTerms: record.meshTerms,
              title: record.title,
              abstract: record.abstract,
              journal: record.journal,
            });
            const combinedText = `${record.title} ${record.abstract ?? ""}`;
            const sampleSize = extractSampleSize(record.abstract);
            const isMulticenter = detectMulticenter(record.publicationTypes, combinedText);
            const isMultinational = detectMultinational(combinedText);
            const isControlled = detectControlled(combinedText);
            const isBlinded = detectBlinded(combinedText);

            const doi = crossref?.doi ?? normalizeDoi(record.doi);
            const publisherUrl = crossref?.url ?? (doi ? `https://doi.org/${doi}` : undefined);
            const pubmedUrl = pubmedUrlForPmid(record.pmid);
            const isOpenAccess = europePmc?.isOpenAccess ?? false;
            const openAccessUrl = europePmc?.openAccessUrl;

            let status = "NORMAL";
            let statusNote: string | undefined;
            if (crossref?.isRetracted) {
              status = "RETRACTED";
              statusNote = crossref.updateNote;
            }

            // Best-effort open-access full-text enrichment. Never fatal —
            // everything downstream just falls back to abstract-only if
            // this fails or the article turns out not to have indexed
            // full text.
            let fullText: OpenAccessFullText | undefined;
            if (isOpenAccess && europePmc?.pmcid) {
              try {
                fullText = await fetchEuropePmcFullText(europePmc.pmcid);
              } catch (err) {
                errors.push(`Full-text fetch failed for PMID ${record.pmid}: ${String(err)}`);
              }
            }

            // EBM appraisal signals (build brief follow-up: ARR/NNT,
            // hard-vs-surrogate outcome, funding transparency, early
            // stopping). All conservative — a missing/ambiguous signal
            // yields UNCLEAR/UNKNOWN/undefined rather than a guess, and
            // full-text sections (when available) take priority over the
            // abstract alone since they're more likely to contain an
            // explicit primary-outcome statement or funding statement.
            const fullTextExtendedText = `${combinedText} ${fullText?.rawText ?? ""}`;
            const outcomeType = classifyOutcomeType({
              abstract: record.abstract,
              abstractStructured: [...(record.abstractStructured ?? []), ...(fullText?.sections ?? [])],
            });
            const arrNnt = extractArrNnt(fullTextExtendedText);
            const funding = classifyFunding({
              fundingStatementFromFullText: fullText?.fundingStatement,
              abstract: record.abstract,
            });
            const earlyStopping = detectEarlyStopping(fullTextExtendedText);

            const scoring = computeImportance({
              articleType,
              isControlled,
              isMulticenter,
              isMultinational,
              isBlinded,
              sampleSize,
              journalTier,
              title: record.title,
              abstract: record.abstract,
              outcomeType,
              wasStoppedEarly: earlyStopping.wasStoppedEarly,
              stoppedEarlyReason: earlyStopping.reason,
            });
            const practiceImpact = derivePracticeImpact(articleType, scoring.score);

            const summaryInput = buildSummaryInputFromPubmedRecord({
              record,
              journalTier,
              articleType,
              sampleSize,
              fullText,
              ebmFacts: {
                outcomeType,
                wasStoppedEarly: earlyStopping.wasStoppedEarly,
                stoppedEarlyReason: earlyStopping.reason,
                arrNnt,
                fundingClassification: funding.classification,
                fundingRawText: funding.rawText,
              },
            });
            let summary: StructuredMedicalSummary | null = null;
            try {
              const raw = await summaryProvider.generateSummary(summaryInput);
              summary = StructuredMedicalSummarySchema.parse(raw);
            } catch (err) {
              errors.push(`Summary generation failed for PMID ${record.pmid}: ${String(err)}`);
              summary = null;
            }

            return {
              kind: "ready",
              article: {
                record,
                crossref,
                europePmc,
                canonicalPublicationDate,
                publicationWeekStart,
                journalTier,
                articleType,
                classificationConfidence: confidence,
                specialtySlugs,
                sampleSize,
                isMulticenter,
                isMultinational,
                importanceScore: scoring.score,
                importanceLabel: scoring.label,
                scoringFactors: scoring.factors,
                practiceImpact: practiceImpact.practiceImpact,
                practiceImpactReason: practiceImpact.practiceImpactReason,
                doi,
                publisherUrl,
                pubmedUrl,
                isOpenAccess,
                openAccessUrl,
                status,
                statusNote,
                summary,
                outcomeType,
                arrNnt,
                funding,
                earlyStopping,
              },
            };
          } catch (err) {
            return { kind: "failed", error: `PMID ${record.pmid}: ${String(err)}` };
          }
        })
      )
    );

    const specialtyRows = await prisma.specialty.findMany();
    const specialtyIdBySlug = new Map(specialtyRows.map((s) => [s.slug, s.id]));

    // Sequential persistence — avoids SQLite write-lock contention and
    // lets us do a final in-memory dedup pass against rows already
    // inserted earlier in this same run.
    const runPersistedLite: ExistingArticleLite[] = [];

    for (const result of prepared) {
      if (result.kind === "duplicate") {
        duplicates++;
        continue;
      }
      if (result.kind === "rejected") {
        rejected++;
        errors.push(result.reason);
        continue;
      }
      if (result.kind === "failed") {
        failures++;
        errors.push(result.error);
        continue;
      }

      const { article: a } = result;
      const sameRunDup = findDuplicate(
        { pmid: a.record.pmid, doi: a.record.doi, title: a.record.title, journal: a.record.journal },
        runPersistedLite
      );
      if (sameRunDup) {
        duplicates++;
        continue;
      }

      try {
        const created = await prisma.article.create({
          data: {
            pmid: a.record.pmid,
            pmcid: a.record.pmcid ?? a.europePmc?.pmcid,
            doi: a.doi,
            title: a.record.title,
            abstract: a.record.abstract,
            abstractStructuredJson: a.record.abstractStructured
              ? JSON.stringify(a.record.abstractStructured)
              : null,
            journal: a.record.journal,
            journalTier: a.journalTier,
            publisher: a.crossref?.publisher,
            language: a.record.language,
            canonicalPublicationDate: a.canonicalPublicationDate,
            electronicPublicationDate: a.record.electronicPublicationDate
              ? new Date(a.record.electronicPublicationDate)
              : null,
            printPublicationDate: a.record.printPublicationDate
              ? new Date(a.record.printPublicationDate)
              : null,
            pubmedIndexDate: a.record.pubmedIndexDate ? new Date(a.record.pubmedIndexDate) : null,
            publicationWeekStart: a.publicationWeekStart,
            articleType: a.articleType,
            articleTypesRawJson: JSON.stringify(a.record.publicationTypes),
            classificationConfidence: a.classificationConfidence,
            sampleSize: a.sampleSize,
            isMulticenter: a.isMulticenter,
            isMultinational: a.isMultinational,
            importanceScore: a.importanceScore,
            importanceLabel: a.importanceLabel,
            scoringFactorsJson: JSON.stringify(a.scoringFactors),
            practiceImpact: a.practiceImpact,
            practiceImpactReason: a.practiceImpactReason,
            outcomeType: a.outcomeType,
            arrPercent: a.arrNnt?.arrPercentPoints,
            nntValue: a.arrNnt?.nnt,
            nntDirection: a.arrNnt?.direction,
            nntTreatmentRate: a.arrNnt?.treatmentRatePercent,
            nntControlRate: a.arrNnt?.controlRatePercent,
            fundingClassification: a.funding.classification,
            fundingRawText: a.funding.rawText,
            wasStoppedEarly: a.earlyStopping.wasStoppedEarly,
            stoppedEarlyReason: a.earlyStopping.reason,
            status: a.status,
            statusNote: a.statusNote,
            publisherUrl: a.publisherUrl,
            pubmedUrl: a.pubmedUrl,
            openAccessUrl: a.openAccessUrl,
            isOpenAccess: a.isOpenAccess,
          },
        });

        for (let i = 0; i < a.record.authors.length; i++) {
          const author = a.record.authors[i];
          const normalizedName = author.fullName.trim().toLowerCase();
          let authorRow = await prisma.author.findFirst({ where: { normalizedName } });
          if (!authorRow) {
            authorRow = await prisma.author.create({
              data: { fullName: author.fullName, normalizedName },
            });
          }
          await prisma.articleAuthor.create({
            data: { articleId: created.id, authorId: authorRow.id, order: i },
          });
        }

        for (const slug of a.specialtySlugs) {
          const specialtyId = specialtyIdBySlug.get(slug);
          if (specialtyId) {
            await prisma.articleSpecialty
              .create({ data: { articleId: created.id, specialtyId } })
              .catch(() => {});
          }
        }

        await prisma.sourceMetadata.create({
          data: { articleId: created.id, source: "PUBMED", rawJson: JSON.stringify(a.record) },
        });
        if (a.crossref) {
          await prisma.sourceMetadata.create({
            data: { articleId: created.id, source: "CROSSREF", rawJson: JSON.stringify(a.crossref) },
          });
        }
        if (a.europePmc) {
          await prisma.sourceMetadata.create({
            data: { articleId: created.id, source: "EUROPEPMC", rawJson: JSON.stringify(a.europePmc) },
          });
        }

        if (a.summary) {
          await prisma.summary.create({ data: { articleId: created.id, ...a.summary } });
          summariesGenerated++;
        }

        runPersistedLite.push({
          id: created.id,
          pmid: created.pmid,
          doi: created.doi,
          title: created.title,
          journal: created.journal,
        });
        parsed++;
      } catch (err) {
        failures++;
        errors.push(`Failed to persist PMID ${a.record.pmid}: ${String(err)}`);
      }
    }

    const status: IngestionRunStats["status"] =
      failures === 0 && rejected === 0 ? "SUCCESS" : parsed > 0 ? "PARTIAL" : "FAILED";

    await prisma.ingestionRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        status,
        candidatesFound: pmids.length,
        parsed,
        duplicates,
        rejected,
        summariesGenerated,
        failures,
        errorLogJson: JSON.stringify(errors.slice(0, 200)),
      },
    });

    return {
      runId: run.id,
      candidatesFound: pmids.length,
      parsed,
      duplicates,
      rejected,
      summariesGenerated,
      failures,
      errors,
      status,
    };
  } catch (err) {
    const message = `Ingestion run failed: ${String(err)}`;
    errors.push(message);
    await prisma.ingestionRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        status: "FAILED",
        parsed,
        duplicates,
        rejected,
        summariesGenerated,
        failures: failures + 1,
        errorLogJson: JSON.stringify(errors.slice(0, 200)),
      },
    });
    return {
      runId: run.id,
      candidatesFound: 0,
      parsed,
      duplicates,
      rejected,
      summariesGenerated,
      failures: failures + 1,
      errors,
      status: "FAILED",
    };
  }
}
