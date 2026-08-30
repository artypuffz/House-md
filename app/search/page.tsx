import { getFeedArticles } from "@/lib/queries";
import { ArticleGrid } from "@/components/ArticleGrid";
import { SearchBox } from "@/components/SearchBox";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const articles = query
    ? await getFeedArticles({ searchQuery: query, includeLowPriority: true, includeRetracted: true, limit: 100 })
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Ara</h1>
      <p className="text-muted-foreground text-sm mb-6">Başlık, dergi, yazar, uzmanlık alanı, DOI veya PMID ile arayın.</p>

      <div className="mb-8 max-w-lg">
        <SearchBox defaultValue={query} />
      </div>

      {query ? (
        <>
          <p className="text-sm text-muted-foreground mb-4">
            &ldquo;{query}&rdquo; için {articles.length} sonuç
          </p>
          <ArticleGrid articles={articles} emptyMessage="Sonuç bulunamadı." />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Aramaya başlamak için yukarıya bir terim girin.</p>
      )}
    </div>
  );
}
