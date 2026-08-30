// Loads DEV_ARTICLE_FIXTURES (clearly-marked fake/dev data, see
// lib/fixtures/devArticles.ts) through the same classification/scoring/
// summarization logic the real ingestion pipeline uses, so the UI can be
// exercised end-to-end without live PubMed/Crossref/Europe PMC calls.
//
// Usage: npm run seed  (or: npx tsx scripts/seed-fixtures.ts)

// Standalone scripts must load .env explicitly — tsx does not do this
// automatically the way `next dev`/`next build` does.
import "dotenv/config";
import { prisma } from "@/lib/db";
import { DEV_ARTICLE_FIXTURES } from "@/lib/fixtures/devArticles";
import { computeCanonicalPublicationDate, isoWeekStart } from "@/lib/normalize/dates";
import {
  classifyArticleType,
  extractSampleSize,
  detectMulticenter,
  detectMultinational,
  detectControlled,
  detectBlinded,
  detectEarlyStopping,
} from "@/lib/classification";
import { classifySpecialties } from "@/lib/specialtyClassifier";
import { computeImportance, derivePracticeImpact } from "@/lib/scoring";
import { classifyOutcomeType } from "@/lib/outcomeClassification";
import { classifyFunding } from "@/lib/fundingClassification";
import { extractArrNnt } from "@/lib/statistics";
import { findJournalConfig } from "@/lib/config/journals";
import { SPECIALTIES } from "@/lib/config/specialties";
import { getSummaryProvider, StructuredMedicalSummarySchema } from "@/lib/summary";

async function main() {
  console.log("[seed] Seeding development fixture data (NOT real research)...");

  const existingSpecialtyCount = await prisma.specialty.count();
  if (existingSpecialtyCount === 0) {
    await prisma.specialty.createMany({
      data: SPECIALTIES.map((s) => ({ slug: s.slug, name: s.name, nameEn: s.nameEn })),
    });
  }
  const specialtyRows = await prisma.specialty.findMany();
  const specialtyIdBySlug = new Map(specialtyRows.map((s) => [s.slug, s.id]));

  const provider = getSummaryProvider();
  let created = 0;
  let skipped = 0;

  for (const fixture of DEV_ARTICLE_FIXTURES) {
    const existing = await prisma.article.findUnique({ where: { pmid: fixture.pmid } });
    if (existing) {
      skipped++;
      continue;
    }

    const abstract = fixture.abstractStructured
      ?.map((s) => `${s.label}: ${s.text}`)
      .join("\n\n");

    const pubDate = new Date();
    pubDate.setUTCDate(pubDate.getUTCDate() - fixture.daysAgo);
    const isoDate = pubDate.toISOString().slice(0, 10);

    const canonicalPublicationDate = computeCanonicalPublicationDate({
      electronicPublicationDate: isoDate,
    });
    const publicationWeekStart = isoWeekStart(canonicalPublicationDate);

    const journalConfig = findJournalConfig(fixture.journal);
    const journalTier: "A" | "B" | "UNRANKED" = journalConfig?.tier ?? "UNRANKED";

    const { articleType, confidence } = classifyArticleType(
      fixture.publicationTypes,
      fixture.title,
      abstract
    );
    const specialtySlugs = classifySpecialties({
      meshTerms: fixture.meshTerms,
      title: fixture.title,
      abstract,
      journal: fixture.journal,
    });
    const combinedText = `${fixture.title} ${abstract ?? ""}`;
    const sampleSize = extractSampleSize(abstract);
    const isMulticenter = detectMulticenter(fixture.publicationTypes, combinedText);
    const isMultinational = detectMultinational(combinedText);
    const isControlled = detectControlled(combinedText);
    const isBlinded = detectBlinded(combinedText);

    const outcomeType = classifyOutcomeType({ abstract, abstractStructured: fixture.abstractStructured });
    const arrNnt = extractArrNnt(combinedText);
    const funding = classifyFunding({ abstract });
    const earlyStopping = detectEarlyStopping(combinedText);

    const scoring = computeImportance({
      articleType,
      isControlled,
      isMulticenter,
      isMultinational,
      isBlinded,
      sampleSize,
      journalTier,
      title: fixture.title,
      abstract,
      outcomeType,
      wasStoppedEarly: earlyStopping.wasStoppedEarly,
      stoppedEarlyReason: earlyStopping.reason,
    });
    const practiceImpact = derivePracticeImpact(articleType, scoring.score);

    const summaryInput = {
      pmid: fixture.pmid,
      doi: fixture.doi,
      title: fixture.title,
      abstract,
      abstractStructured: fixture.abstractStructured,
      journal: fixture.journal,
      journalTier,
      articleType,
      meshTerms: fixture.meshTerms,
      publicationTypes: fixture.publicationTypes,
      sampleSize,
      isRandomized: articleType.startsWith("RCT"),
      isControlled,
      isMulticenter,
      isMultinational,
      isBlinded,
      outcomeType,
      wasStoppedEarly: earlyStopping.wasStoppedEarly,
      stoppedEarlyReason: earlyStopping.reason,
      arrNnt,
      fundingClassification: funding.classification,
      fundingRawText: funding.rawText,
    };
    const rawSummary = await provider.generateSummary(summaryInput);
    const summary = StructuredMedicalSummarySchema.parse(rawSummary);

    const article = await prisma.article.create({
      data: {
        pmid: fixture.pmid,
        doi: fixture.doi,
        title: fixture.title,
        abstract,
        abstractStructuredJson: fixture.abstractStructured
          ? JSON.stringify(fixture.abstractStructured)
          : null,
        journal: fixture.journal,
        journalTier,
        language: "eng",
        canonicalPublicationDate,
        electronicPublicationDate: canonicalPublicationDate,
        publicationWeekStart,
        articleType,
        articleTypesRawJson: JSON.stringify(fixture.publicationTypes),
        classificationConfidence: confidence,
        sampleSize,
        isMulticenter,
        isMultinational,
        importanceScore: scoring.score,
        importanceLabel: scoring.label,
        scoringFactorsJson: JSON.stringify(scoring.factors),
        practiceImpact: practiceImpact.practiceImpact,
        practiceImpactReason: practiceImpact.practiceImpactReason,
        outcomeType,
        arrPercent: arrNnt?.arrPercentPoints,
        nntValue: arrNnt?.nnt,
        nntDirection: arrNnt?.direction,
        nntTreatmentRate: arrNnt?.treatmentRatePercent,
        nntControlRate: arrNnt?.controlRatePercent,
        fundingClassification: funding.classification,
        fundingRawText: funding.rawText,
        wasStoppedEarly: earlyStopping.wasStoppedEarly,
        stoppedEarlyReason: earlyStopping.reason,
        status: fixture.isRetracted ? "RETRACTED" : "NORMAL",
        statusNote: fixture.isRetracted
          ? "[DEV FIXTURE] Bu geri çekilme, arayüzdeki RETRACTED rozetini test etmek için oluşturulmuş örnek veridir."
          : undefined,
        publisherUrl: fixture.doi ? `https://doi.org/${fixture.doi}` : undefined,
        pubmedUrl: `https://pubmed.ncbi.nlm.nih.gov/${fixture.pmid}/`,
        isOpenAccess: false,
      },
    });

    for (let i = 0; i < fixture.authors.length; i++) {
      const a = fixture.authors[i];
      const normalizedName = a.fullName.trim().toLowerCase();
      let authorRow = await prisma.author.findFirst({ where: { normalizedName } });
      if (!authorRow) {
        authorRow = await prisma.author.create({ data: { fullName: a.fullName, normalizedName } });
      }
      await prisma.articleAuthor.create({
        data: { articleId: article.id, authorId: authorRow.id, order: i },
      });
    }

    for (const slug of specialtySlugs) {
      const specialtyId = specialtyIdBySlug.get(slug);
      if (specialtyId) {
        await prisma.articleSpecialty.create({ data: { articleId: article.id, specialtyId } });
      }
    }

    await prisma.sourceMetadata.create({
      data: {
        articleId: article.id,
        source: "PUBMED",
        rawJson: JSON.stringify({
          pmid: fixture.pmid,
          doi: fixture.doi,
          title: fixture.title,
          abstract,
          meshTerms: fixture.meshTerms,
          publicationTypes: fixture.publicationTypes,
          journal: fixture.journal,
          note: "DEV FIXTURE — not fetched from a live API",
        }),
      },
    });

    await prisma.summary.create({ data: { articleId: article.id, ...summary } });

    created++;
  }

  console.log(`[seed] Done. created=${created} skipped(existing)=${skipped}`);
}

main()
  .catch((err) => {
    console.error("[seed] Fatal error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
