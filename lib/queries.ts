// Server-side data access helpers backing the UI pages. Keeps Prisma
// query shape + DTO mapping (Date -> ISO string, JSON columns -> parsed)
// in one place.

import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isoWeekStart, isoWeekLabel } from "./normalize/dates";

const ARTICLE_INCLUDE = {
  specialties: { include: { specialty: true } },
  authors: { include: { author: true }, orderBy: { order: "asc" as const } },
  summaries: { where: { isCurrent: true }, take: 1 },
  bookmark: true,
  readStatus: true,
} satisfies Prisma.ArticleInclude;

export type ArticleWithRelations = Prisma.ArticleGetPayload<{ include: typeof ARTICLE_INCLUDE }>;

export interface ArticleCardDTO {
  id: string;
  title: string;
  journal: string;
  journalTier: string;
  canonicalPublicationDate: string;
  articleType: string;
  importanceScore: number;
  importanceLabel: string;
  practiceImpact: string;
  status: string;
  statusNote: string | null;
  specialties: { slug: string; name: string }[];
  bottomLine: string | null;
  sourceType: string | null;
  isBookmarked: boolean;
  isRead: boolean;
  pubmedUrl: string | null;
  publisherUrl: string | null;
  outcomeType: string;
  wasStoppedEarly: boolean;
  stoppedEarlyReason: string | null;
  fundingClassification: string;
}

export function toArticleCardDTO(article: ArticleWithRelations): ArticleCardDTO {
  const summary = article.summaries[0];
  return {
    id: article.id,
    title: article.title,
    journal: article.journal,
    journalTier: article.journalTier,
    canonicalPublicationDate: article.canonicalPublicationDate.toISOString(),
    articleType: article.articleType,
    importanceScore: article.importanceScore,
    importanceLabel: article.importanceLabel,
    practiceImpact: article.practiceImpact,
    status: article.status,
    statusNote: article.statusNote,
    specialties: article.specialties.map((s) => ({ slug: s.specialty.slug, name: s.specialty.name })),
    bottomLine: summary?.bottomLine ?? null,
    sourceType: summary?.sourceType ?? null,
    isBookmarked: !!article.bookmark,
    isRead: article.readStatus?.isRead ?? false,
    pubmedUrl: article.pubmedUrl,
    publisherUrl: article.publisherUrl,
    outcomeType: article.outcomeType,
    wasStoppedEarly: article.wasStoppedEarly,
    stoppedEarlyReason: article.stoppedEarlyReason,
    fundingClassification: article.fundingClassification,
  };
}

export type SortBy = "importance" | "newest" | "specialty";

export interface FeedFilters {
  weekStart?: Date;
  specialtySlug?: string;
  sortBy?: SortBy;
  unreadOnly?: boolean;
  bookmarkedOnly?: boolean;
  includeLowPriority?: boolean;
  includeRetracted?: boolean;
  searchQuery?: string;
  limit?: number;
}

export async function getFeedArticles(filters: FeedFilters = {}): Promise<ArticleCardDTO[]> {
  const {
    weekStart,
    specialtySlug,
    sortBy = "importance",
    unreadOnly,
    bookmarkedOnly,
    includeLowPriority = false,
    includeRetracted = false,
    searchQuery,
    limit,
  } = filters;

  const where: NonNullable<Parameters<typeof prisma.article.findMany>[0]>["where"] = {};

  // Retracted articles are excluded from the default curated feed (they're
  // no longer "current best evidence") but remain reachable via search,
  // bookmarks, and their detail page — always with a prominent banner.
  if (!includeRetracted) where.status = { not: "RETRACTED" };

  if (!includeLowPriority) where.importanceLabel = { not: "LOW_PRIORITY" };
  if (weekStart) where.publicationWeekStart = weekStart;
  if (specialtySlug) where.specialties = { some: { specialty: { slug: specialtySlug } } };
  if (unreadOnly) where.readStatus = { is: null };
  if (bookmarkedOnly) where.bookmark = { isNot: null };
  if (searchQuery) {
    const q = searchQuery.trim();
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { journal: { contains: q } },
        { doi: { contains: q } },
        { pmid: { contains: q } },
        { authors: { some: { author: { fullName: { contains: q } } } } },
        { specialties: { some: { specialty: { name: { contains: q } } } } },
      ];
    }
  }

  const orderBy =
    sortBy === "newest"
      ? [{ canonicalPublicationDate: "desc" as const }]
      : sortBy === "specialty"
      ? [{ journal: "asc" as const }]
      : [{ importanceScore: "desc" as const }, { canonicalPublicationDate: "desc" as const }];

  const articles = await prisma.article.findMany({
    where,
    include: ARTICLE_INCLUDE,
    orderBy,
    take: limit,
  });

  // Also always show RETRACTED articles that are bookmarked/explicitly queried
  return articles.map(toArticleCardDTO);
}

export async function getRetractedArticles(): Promise<ArticleCardDTO[]> {
  const articles = await prisma.article.findMany({
    where: { status: "RETRACTED" },
    include: ARTICLE_INCLUDE,
    orderBy: { canonicalPublicationDate: "desc" },
  });
  return articles.map(toArticleCardDTO);
}

export function getCurrentWeekStart(): Date {
  return isoWeekStart(new Date());
}

export interface WeekSummary {
  weekStart: string;
  label: string;
  count: number;
}

export async function getArchiveWeeks(): Promise<WeekSummary[]> {
  const grouped = await prisma.article.groupBy({
    by: ["publicationWeekStart"],
    where: { importanceLabel: { not: "LOW_PRIORITY" }, status: { not: "RETRACTED" } },
    _count: { _all: true },
    orderBy: { publicationWeekStart: "desc" },
  });
  return grouped.map((g) => ({
    weekStart: g.publicationWeekStart.toISOString(),
    label: isoWeekLabel(g.publicationWeekStart),
    count: g._count._all,
  }));
}

export interface SpecialtySummary {
  slug: string;
  name: string;
  nameEn: string;
  count: number;
}

export async function getSpecialtiesWithCounts(weekStart?: Date): Promise<SpecialtySummary[]> {
  const specialties = await prisma.specialty.findMany({
    include: {
      articles: {
        where: {
          article: {
            importanceLabel: { not: "LOW_PRIORITY" },
            status: { not: "RETRACTED" },
            ...(weekStart ? { publicationWeekStart: weekStart } : {}),
          },
        },
      },
    },
  });
  return specialties
    .map((s) => ({ slug: s.slug, name: s.name, nameEn: s.nameEn, count: s.articles.length }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}

export interface WeekStats {
  total: number;
  mustRead: number;
  important: number;
  worthKnowing: number;
  specialtiesRepresented: number;
}

export async function getWeekStats(weekStart?: Date): Promise<WeekStats> {
  const where = {
    importanceLabel: { not: "LOW_PRIORITY" as const },
    status: { not: "RETRACTED" as const },
    ...(weekStart ? { publicationWeekStart: weekStart } : {}),
  };
  const [mustRead, important, worthKnowing, specialties] = await Promise.all([
    prisma.article.count({ where: { ...where, importanceLabel: "MUST_READ" } }),
    prisma.article.count({ where: { ...where, importanceLabel: "IMPORTANT" } }),
    prisma.article.count({ where: { ...where, importanceLabel: "WORTH_KNOWING" } }),
    getSpecialtiesWithCounts(weekStart),
  ]);
  return {
    total: mustRead + important + worthKnowing,
    mustRead,
    important,
    worthKnowing,
    specialtiesRepresented: specialties.length,
  };
}

export async function getArticleDetail(id: string) {
  const article = await prisma.article.findUnique({
    where: { id },
    include: {
      specialties: { include: { specialty: true } },
      authors: { include: { author: true }, orderBy: { order: "asc" } },
      summaries: { orderBy: { generatedAt: "desc" } },
      bookmark: true,
      readStatus: true,
    },
  });
  return article;
}

export async function getLastIngestionRun() {
  return prisma.ingestionRun.findFirst({ orderBy: { startedAt: "desc" } });
}

export async function getIngestionRuns(limit = 20) {
  return prisma.ingestionRun.findMany({ orderBy: { startedAt: "desc" }, take: limit });
}

export async function getDbStats() {
  const [totalArticles, totalSummaries, byLabel, bookmarks] = await Promise.all([
    prisma.article.count(),
    prisma.summary.count({ where: { isCurrent: true } }),
    prisma.article.groupBy({ by: ["importanceLabel"], _count: { _all: true } }),
    prisma.bookmark.count(),
  ]);
  return {
    totalArticles,
    totalSummaries,
    byLabel: Object.fromEntries(byLabel.map((b) => [b.importanceLabel, b._count._all])),
    bookmarks,
  };
}
