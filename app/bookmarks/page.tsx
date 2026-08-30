import { getFeedArticles } from "@/lib/queries";
import { ArticleGrid } from "@/components/ArticleGrid";

export const dynamic = "force-dynamic";

export default async function BookmarksPage() {
  const articles = await getFeedArticles({
    bookmarkedOnly: true,
    includeLowPriority: true,
    includeRetracted: true,
    sortBy: "newest",
  });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Kaydedilenler</h1>
      <p className="text-muted-foreground text-sm mb-6">Daha sonra okumak için kaydettiğiniz çalışmalar.</p>
      <ArticleGrid articles={articles} emptyMessage="Henüz kaydedilen çalışma yok." />
    </div>
  );
}
