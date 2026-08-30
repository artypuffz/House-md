import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getFeedArticles, type SortBy } from "@/lib/queries";
import { ArticleGrid } from "@/components/ArticleGrid";
import { SortControl } from "@/components/SortControl";

export const dynamic = "force-dynamic";

export default async function SpecialtyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; unread?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const sortBy = (sp.sort as SortBy) ?? "importance";
  const unreadOnly = sp.unread === "1";

  const specialty = await prisma.specialty.findUnique({ where: { slug } });
  if (!specialty) notFound();

  const articles = await getFeedArticles({ specialtySlug: slug, sortBy, unreadOnly });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{specialty.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{specialty.nameEn}</p>
        </div>
        <SortControl currentSort={sortBy} unreadOnly={unreadOnly} />
      </div>
      <ArticleGrid articles={articles} emptyMessage="Bu uzmanlık alanında henüz makale yok." />
    </div>
  );
}
