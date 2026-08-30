// Batch summary regeneration. See docs/SUMMARIZATION.md §10.
//
// Usage:
//   npx tsx scripts/regenerate-summaries.ts
//   npx tsx scripts/regenerate-summaries.ts --only-missing

// Standalone scripts must load .env explicitly — tsx does not do this
// automatically the way `next dev`/`next build` does.
import "dotenv/config";
import { prisma } from "@/lib/db";
import { getSummaryProvider, StructuredMedicalSummarySchema } from "@/lib/summary";
import { buildSummaryInputFromStoredArticle, ebmFactsFromArticle } from "@/lib/ingestion/summaryInput";
import { fetchEuropePmcFullText } from "@/lib/sources/europepmc";

async function main() {
  const onlyMissing = process.argv.includes("--only-missing");
  const provider = getSummaryProvider();

  const articles = await prisma.article.findMany({
    include: { sourceMetadata: true, summaries: { where: { isCurrent: true } } },
  });

  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (const article of articles) {
    if (onlyMissing && article.summaries.length > 0) {
      skipped++;
      continue;
    }

    const pubmedMeta = article.sourceMetadata.find((m) => m.source === "PUBMED");
    const pubmedRaw = pubmedMeta ? JSON.parse(pubmedMeta.rawJson) : undefined;
    const fullText =
      article.isOpenAccess && article.pmcid
        ? await fetchEuropePmcFullText(article.pmcid).catch(() => undefined)
        : undefined;
    const input = buildSummaryInputFromStoredArticle(article, pubmedRaw, fullText, ebmFactsFromArticle(article));

    try {
      const raw = await provider.generateSummary(input);
      const summary = StructuredMedicalSummarySchema.parse(raw);

      await prisma.$transaction([
        prisma.summary.updateMany({
          where: { articleId: article.id, isCurrent: true },
          data: { isCurrent: false },
        }),
        prisma.summary.create({ data: { articleId: article.id, ...summary } }),
      ]);
      updated++;
    } catch (err) {
      failed++;
      console.error(`[regenerate-summaries] Failed for article ${article.id} (PMID ${article.pmid}):`, err);
    }
  }

  console.log(`[regenerate-summaries] updated=${updated} skipped=${skipped} failed=${failed}`);
}

main()
  .catch((err) => {
    console.error("[regenerate-summaries] Fatal error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
