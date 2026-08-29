import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSummaryProvider, StructuredMedicalSummarySchema } from "@/lib/summary";
import { buildSummaryInputFromStoredArticle, ebmFactsFromArticle } from "@/lib/ingestion/summaryInput";
import { fetchEuropePmcFullText } from "@/lib/sources/europepmc";

export const maxDuration = 60;

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await prisma.article.findUnique({
    where: { id },
    include: { sourceMetadata: true },
  });
  if (!article) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const pubmedMeta = article.sourceMetadata.find((m) => m.source === "PUBMED");
  const pubmedRaw = pubmedMeta ? JSON.parse(pubmedMeta.rawJson) : undefined;

  // Best-effort: re-fetch open-access full text live (never persisted to
  // the DB — see build brief §53) rather than losing it on regeneration.
  const fullText =
    article.isOpenAccess && article.pmcid
      ? await fetchEuropePmcFullText(article.pmcid).catch(() => undefined)
      : undefined;

  const input = buildSummaryInputFromStoredArticle(article, pubmedRaw, fullText, ebmFactsFromArticle(article));
  const provider = getSummaryProvider();

  try {
    const raw = await provider.generateSummary(input);
    const summary = StructuredMedicalSummarySchema.parse(raw);

    await prisma.$transaction([
      prisma.summary.updateMany({ where: { articleId: id, isCurrent: true }, data: { isCurrent: false } }),
      prisma.summary.create({ data: { articleId: id, ...summary } }),
    ]);

    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return NextResponse.json({ error: `Summary regeneration failed: ${String(err)}` }, { status: 500 });
  }
}
