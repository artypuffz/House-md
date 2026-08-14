import Link from "next/link";
import {
  getCurrentWeekStart,
  getFeedArticles,
  getWeekStats,
  getSpecialtiesWithCounts,
  type SortBy,
  type ArticleCardDTO,
} from "@/lib/queries";
import { isoWeekLabel } from "@/lib/normalize/dates";
import { ArticleCard } from "@/components/ArticleCard";
import { SortControl } from "@/components/SortControl";
import { StatTile } from "@/components/StatTile";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; unread?: string }>;
}) {
  const params = await searchParams;
  const sortBy = (params.sort as SortBy) ?? "importance";
  const unreadOnly = params.unread === "1";

  const weekStart = getCurrentWeekStart();
  const [stats, articles, specialties] = await Promise.all([
    getWeekStats(weekStart),
    getFeedArticles({ weekStart, sortBy, unreadOnly }),
    getSpecialtiesWithCounts(weekStart),
  ]);

  const mustRead = articles.filter((a) => a.importanceLabel === "MUST_READ");
  const important = articles.filter((a) => a.importanceLabel === "IMPORTANT");
  const worthKnowing = articles.filter((a) => a.importanceLabel === "WORTH_KNOWING");

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Medical Evidence Weekly</h1>
        <p className="mt-1 text-muted-foreground">
          Bu hafta tıpta gerçekten bilinmeye değer çalışmalar
          <span className="mx-1.5">·</span>
          <span className="font-medium text-foreground">{isoWeekLabel(weekStart)}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <StatTile label="Toplam çalışma" value={stats.total} />
        <StatTile label="Mutlaka Oku" value={stats.mustRead} accent="red" />
        <StatTile label="Önemli" value={stats.important} accent="amber" />
        <StatTile label="Uzmanlık alanı" value={stats.specialtiesRepresented} />
      </div>

      {specialties.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2">
          {specialties.slice(0, 14).map((s) => (
            <Link
              key={s.slug}
              href={`/specialty/${s.slug}`}
              className="text-xs rounded-full border border-border px-3 py-1 text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors"
            >
              {s.name} <span className="text-muted-foreground/70">({s.count})</span>
            </Link>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <h2 className="text-lg font-semibold">Haftanın Öne Çıkanları</h2>
        <SortControl currentSort={sortBy} unreadOnly={unreadOnly} />
      </div>

      {articles.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-10">
          <FeedSection title="Mutlaka Oku" articles={mustRead} />
          <FeedSection title="Önemli" articles={important} />
          <FeedSection title="Bilinmeye Değer" articles={worthKnowing} />
        </div>
      )}
    </div>
  );
}

function FeedSection({ title, articles }: { title: string; articles: ArticleCardDTO[] }) {
  if (articles.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {articles.map((a) => (
          <ArticleCard key={a.id} article={a} />
        ))}
      </div>
    </section>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
      <p className="font-medium text-foreground">Bu hafta için henüz makale yok.</p>
      <p className="mt-1 text-sm">
        Alım (ingestion) henüz çalışmadı ya da bu hafta uygun kanıt bulunamadı.{" "}
        <Link href="/archive" className="text-accent hover:underline">
          Arşivi
        </Link>{" "}
        inceleyebilir ya da{" "}
        <Link href="/admin" className="text-accent hover:underline">
          admin sayfasından
        </Link>{" "}
        manuel çalıştırabilirsiniz.
      </p>
    </div>
  );
}
