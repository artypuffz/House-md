import { notFound } from "next/navigation";
import { getFeedArticles, getWeekStats, type SortBy } from "@/lib/queries";
import { isoWeekLabel } from "@/lib/normalize/dates";
import { ArticleGrid } from "@/components/ArticleGrid";
import { SortControl } from "@/components/SortControl";
import { StatTile } from "@/components/StatTile";

export const dynamic = "force-dynamic";

export default async function ArchiveWeekPage({
  params,
  searchParams,
}: {
  params: Promise<{ week: string }>;
  searchParams: Promise<{ sort?: string; unread?: string }>;
}) {
  const { week } = await params;
  const sp = await searchParams;
  const sortBy = (sp.sort as SortBy) ?? "importance";
  const unreadOnly = sp.unread === "1";

  const weekStart = new Date(`${week}T00:00:00.000Z`);
  if (Number.isNaN(weekStart.getTime())) notFound();

  const [articles, stats] = await Promise.all([
    getFeedArticles({ weekStart, sortBy, unreadOnly }),
    getWeekStats(weekStart),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{isoWeekLabel(weekStart)}</h1>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <StatTile label="Toplam çalışma" value={stats.total} />
        <StatTile label="Mutlaka Oku" value={stats.mustRead} accent="red" />
        <StatTile label="Önemli" value={stats.important} accent="amber" />
        <StatTile label="Uzmanlık alanı" value={stats.specialtiesRepresented} />
      </div>

      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <h2 className="text-lg font-semibold">Çalışmalar</h2>
        <SortControl currentSort={sortBy} unreadOnly={unreadOnly} />
      </div>

      <ArticleGrid articles={articles} emptyMessage="Bu hafta için makale bulunamadı." />
    </div>
  );
}
