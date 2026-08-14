import { isAdminConfigured, isAdminAuthed } from "@/lib/adminAuth";
import { getIngestionRuns, getDbStats, getRetractedArticles } from "@/lib/queries";
import { adminLogin, adminLogout, triggerIngestion } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDateTr } from "@/lib/display";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = isAdminConfigured();
  const authed = await isAdminAuthed();

  if (configured && !authed) {
    return (
      <div className="mx-auto max-w-sm px-4 py-16">
        <h1 className="text-xl font-bold mb-4">Admin Girişi</h1>
        <form action={adminLogin} className="space-y-3">
          <input
            type="password"
            name="password"
            placeholder="Admin şifresi"
            required
            className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm"
          />
          {error && <p className="text-sm text-red-600">Hatalı şifre.</p>}
          <SubmitButton pendingText="Giriş yapılıyor…">Giriş Yap</SubmitButton>
        </form>
      </div>
    );
  }

  const [runs, stats, retracted] = await Promise.all([
    getIngestionRuns(15),
    getDbStats(),
    getRetractedArticles(),
  ]);
  const lastRun = runs[0];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Admin / Hata Ayıklama</h1>
        {configured && (
          <form action={adminLogout}>
            <button type="submit" className="text-sm text-muted-foreground hover:text-foreground">
              Çıkış yap
            </button>
          </form>
        )}
      </div>

      {!configured && (
        <div className="mb-6 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          ADMIN_PASSWORD ayarlanmamış — bu sayfa herkese açık. Bu uygulamayı herkese açık bir adreste
          dağıtırsanız .env dosyasında ADMIN_PASSWORD tanımlayın.
        </div>
      )}

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">Manuel Alım (Ingestion)</h2>
        <div className="rounded-lg border border-border p-4 flex items-center justify-between flex-wrap gap-3">
          <div className="text-sm text-muted-foreground">
            {lastRun ? (
              <>
                Son çalışma: <span className="text-foreground font-medium">{lastRun.status}</span>
                {" · "}
                {formatDateTr(lastRun.startedAt)}
              </>
            ) : (
              "Henüz hiç ingestion çalışmadı."
            )}
          </div>
          <form action={triggerIngestion}>
            <SubmitButton pendingText="Çalışıyor… (bu birkaç dakika sürebilir)">Şimdi Çalıştır</SubmitButton>
          </form>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">Veritabanı İstatistikleri</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Toplam makale" value={stats.totalArticles} />
          <Stat label="Mutlaka Oku" value={stats.byLabel.MUST_READ ?? 0} />
          <Stat label="Önemli" value={stats.byLabel.IMPORTANT ?? 0} />
          <Stat label="Bilinmeye Değer" value={stats.byLabel.WORTH_KNOWING ?? 0} />
          <Stat label="Düşük öncelik (gizli)" value={stats.byLabel.LOW_PRIORITY ?? 0} />
          <Stat label="Güncel özet sayısı" value={stats.totalSummaries} />
          <Stat label="Kaydedilenler" value={stats.bookmarks} />
          <Stat label="Geri çekilen" value={retracted.length} />
        </div>
      </section>

      {retracted.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Geri Çekilen Makaleler (RETRACTED)</h2>
          <ul className="rounded-lg border border-border divide-y divide-border">
            {retracted.map((a) => (
              <li key={a.id} className="px-4 py-2.5 text-sm">
                <Link href={`/article/${a.id}`} className="hover:text-accent">
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold mb-3">Son Ingestion Çalışmaları</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left text-xs text-muted-foreground uppercase tracking-wide">
              <tr>
                <th className="px-3 py-2">Başlangıç</th>
                <th className="px-3 py-2">Tetikleyici</th>
                <th className="px-3 py-2">Durum</th>
                <th className="px-3 py-2 text-right">Aday</th>
                <th className="px-3 py-2 text-right">İşlenen</th>
                <th className="px-3 py-2 text-right">Mükerrer</th>
                <th className="px-3 py-2 text-right">Reddedilen</th>
                <th className="px-3 py-2 text-right">Özet</th>
                <th className="px-3 py-2 text-right">Hata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {runs.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                    Henüz çalışma kaydı yok.
                  </td>
                </tr>
              )}
              {runs.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{formatDateTr(r.startedAt)}</td>
                  <td className="px-3 py-2">{r.triggeredBy}</td>
                  <td className="px-3 py-2">
                    <StatusPill status={r.status} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.candidatesFound}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.parsed}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.duplicates}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.rejected}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.summariesGenerated}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.failures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <div className="text-xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const cls =
    status === "SUCCESS"
      ? "text-emerald-700 dark:text-emerald-400"
      : status === "PARTIAL"
      ? "text-amber-700 dark:text-amber-400"
      : status === "FAILED"
      ? "text-red-700 dark:text-red-400"
      : "text-muted-foreground";
  return <span className={`font-medium ${cls}`}>{status}</span>;
}
