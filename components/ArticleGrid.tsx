import type { ArticleCardDTO } from "@/lib/queries";
import { ArticleCard } from "./ArticleCard";

export function ArticleGrid({ articles, emptyMessage }: { articles: ArticleCardDTO[]; emptyMessage: string }) {
  if (articles.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground text-sm">
        {emptyMessage}
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {articles.map((a) => (
        <ArticleCard key={a.id} article={a} />
      ))}
    </div>
  );
}
