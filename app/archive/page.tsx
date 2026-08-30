import Link from "next/link";
import { getArchiveWeeks } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ArchivePage() {
  const weeks = await getArchiveWeeks();

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Arşiv</h1>
      <p className="text-muted-foreground text-sm mb-8">Geçmiş haftaların kanıt özetleri.</p>

      {weeks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Henüz arşivlenmiş hafta yok.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
          {weeks.map((w) => (
            <li key={w.weekStart}>
              <Link
                href={`/archive/${w.weekStart.slice(0, 10)}`}
                className="flex items-center justify-between px-4 py-3.5 hover:bg-surface-muted transition-colors"
              >
                <span className="font-medium">{w.label}</span>
                <span className="text-sm text-muted-foreground">{w.count} çalışma</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
