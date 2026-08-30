import { notFound } from "next/navigation";
import Link from "next/link";
import { getArticleDetail } from "@/lib/queries";
import {
  ARTICLE_TYPE_LABELS,
  IMPORTANCE_LABEL_META,
  PRACTICE_IMPACT_LABELS,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  OUTCOME_TYPE_LABELS,
  FUNDING_CLASSIFICATION_LABELS,
  EARLY_STOPPING_REASON_LABELS,
  formatDateTr,
} from "@/lib/display";
import { BookmarkButton } from "@/components/BookmarkButton";
import { ReadToggle } from "@/components/ReadToggle";
import { RegenerateSummaryButton } from "@/components/RegenerateSummaryButton";

export const dynamic = "force-dynamic";

interface ScoringFactor {
  factor: string;
  points: number;
  explanation: string;
}

export default async function ArticleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getArticleDetail(id);
  if (!article) notFound();

  const importance = IMPORTANCE_LABEL_META[article.importanceLabel];
  const statusMeta = STATUS_LABELS[article.status];
  const practiceImpact = PRACTICE_IMPACT_LABELS[article.practiceImpact];
  const typeLabel = ARTICLE_TYPE_LABELS[article.articleType] ?? article.articleType;
  const outcomeMeta = OUTCOME_TYPE_LABELS[article.outcomeType];
  const fundingMeta = FUNDING_CLASSIFICATION_LABELS[article.fundingClassification];
  const hasNnt =
    article.nntValue !== null &&
    article.nntDirection !== null &&
    article.arrPercent !== null &&
    article.nntTreatmentRate !== null &&
    article.nntControlRate !== null;
  const summary = article.summaries.find((s) => s.isCurrent) ?? article.summaries[0];
  const scoringFactors: ScoringFactor[] = JSON.parse(article.scoringFactorsJson);
  const authors = article.authors.map((a) => a.author.fullName);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Bu Hafta&apos;ya dön
      </Link>

      {statusMeta && (
        <div className={`mt-4 rounded-md px-4 py-3 text-sm font-semibold ${statusMeta.className}`}>
          {statusMeta.text}
          {article.statusNote && <p className="mt-1 font-normal text-sm opacity-90">{article.statusNote}</p>}
        </div>
      )}

      {article.wasStoppedEarly && (
        <div className="mt-4 rounded-md px-4 py-3 text-sm font-semibold bg-amber-600/15 text-amber-800 dark:text-amber-300 border border-amber-600/30">
          ⚠ Çalışma {EARLY_STOPPING_REASON_LABELS[article.stoppedEarlyReason ?? "UNSPECIFIED"]}.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {importance && (
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${importance.badgeClass}`}>
            {importance.text}
          </span>
        )}
        {outcomeMeta && (
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold border ${outcomeMeta.className}`}>
            {outcomeMeta.text}
          </span>
        )}
        <span className="text-xs text-muted-foreground">{importance?.description}</span>
      </div>

      <h1 className="mt-3 text-2xl sm:text-3xl font-bold leading-tight">{article.title}</h1>

      <p className="mt-2 text-sm text-muted-foreground">
        {authors.length > 0 ? authors.join(", ") : "Yazar bilgisi mevcut değil"}
      </p>

      <p className="mt-3 text-sm">
        <span className="font-medium">{article.journal}</span>
        {" · "}
        {typeLabel}
        {" · "}
        {formatDateTr(article.canonicalPublicationDate)}
        {article.journalTier !== "UNRANKED" && (
          <>
            {" · "}
            <span className="text-muted-foreground">Dergi katmanı: {article.journalTier}</span>
          </>
        )}
      </p>

      {article.specialties.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {article.specialties.map((s) => (
            <Link
              key={s.specialtyId}
              href={`/specialty/${s.specialty.slug}`}
              className="text-xs rounded-full border border-border px-2.5 py-1 text-muted-foreground hover:text-foreground hover:border-foreground/30"
            >
              {s.specialty.name}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {article.pubmedUrl && (
          <a href={article.pubmedUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 text-sm rounded-md border border-border font-medium hover:border-foreground/30">
            PubMed&apos;de Aç
          </a>
        )}
        {article.publisherUrl && (
          <a href={article.publisherUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 text-sm rounded-md border border-border font-medium hover:border-foreground/30">
            Yayıncıda Aç
          </a>
        )}
        {article.openAccessUrl && (
          <a href={article.openAccessUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 text-sm rounded-md border border-border font-medium hover:border-foreground/30">
            Açık Erişim Tam Metin
          </a>
        )}
        <BookmarkButton articleId={article.id} initialBookmarked={!!article.bookmark} size="md" />
        <ReadToggle articleId={article.id} initialRead={article.readStatus?.isRead ?? false} />
      </div>

      <hr className="my-8 border-border" />

      {summary ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            {summary.sourceType && (
              <span className="text-xs text-muted-foreground border border-border rounded px-2 py-1">
                {SOURCE_TYPE_LABELS[summary.sourceType]}
              </span>
            )}
            <RegenerateSummaryButton articleId={article.id} />
          </div>

          <SummarySection title="Özet (Bottom Line)" content={summary.bottomLine} emphasize />
          <SummarySection title="Neden Önemli?" content={summary.whyItMatters} />
          <SummarySection title="Çalışma Tasarımı" content={summary.studyDesign} />
          <SummarySection title="Popülasyon" content={summary.population} />
          <SummarySection title="Girişim / Maruziyet" content={summary.intervention} />
          <SummarySection title="Karşılaştırma" content={summary.comparator} />
          <SummarySection title="Birincil Sonlanım Noktası" content={summary.primaryOutcome} />
          <SummarySection title="Ana Bulgular" content={summary.mainResults} />

          {hasNnt && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Etki Büyüklüğü (Tahmini)
              </h3>
              <p className="text-sm leading-relaxed">
                Mutlak risk farkı: <span className="font-medium tabular-nums">{article.arrPercent!.toFixed(1)} puan</span>
                {" "}({article.nntTreatmentRate}% vs {article.nntControlRate}%)
                {" · "}
                {article.nntDirection === "BENEFIT" ? "NNT" : "NNH"}
                {" ≈ "}
                <span className="font-medium tabular-nums">{article.nntValue}</span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Bu değer, kaynak metindeki iki grup olay oranından basit bir metin çıkarımıyla hesaplanmıştır — doğrulanmış
                bir istatistik değildir, orijinal kaynaktan mutlaka teyit edin.
              </p>
            </div>
          )}

          <SummarySection title="Klinik Çıkarım" content={summary.clinicalTakeaway} />

          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold mb-1">Bu Çalışma Pratiği Değiştirir mi?</h3>
            <p className={`text-sm font-bold ${practiceImpact?.className ?? ""}`}>{practiceImpact?.text ?? article.practiceImpact}</p>
            {article.practiceImpactReason && (
              <p className="mt-1 text-sm text-muted-foreground">{article.practiceImpactReason}</p>
            )}
          </div>

          {(article.fundingRawText || fundingMeta) && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Finansman</h3>
              {fundingMeta && (
                <p className={`text-sm font-semibold ${fundingMeta.className}`}>{fundingMeta.text}</p>
              )}
              {article.fundingRawText && (
                <p className="mt-1 text-sm text-muted-foreground">Kaynakta belirtilen: &ldquo;{article.fundingRawText}&rdquo;</p>
              )}
            </div>
          )}

          {summary.limitations && <SummarySection title="Kısıtlılıklar" content={summary.limitations} />}

          <p className="text-xs text-muted-foreground">
            Özet motoru: {summary.provider}@{summary.providerVersion} · Oluşturulma: {formatDateTr(summary.generatedAt)}
            {summary.isFallback && " · Deterministik (LLM kullanılmadı)"}
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">Bu makale için henüz özet oluşturulamadı.</p>
          <div className="mt-3 flex justify-center">
            <RegenerateSummaryButton articleId={article.id} />
          </div>
        </div>
      )}

      <hr className="my-8 border-border" />

      <details className="rounded-lg border border-border p-4">
        <summary className="cursor-pointer text-sm font-semibold">Bu çalışma neden öncelikli? (Puanlama şeffaflığı)</summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Önem puanı ({Math.round(article.importanceScore)}/100) doğrulanmış bir bibliyometrik ölçüt değildir; yalnızca
          kişisel okuma akışını sıralamak için kullanılan dahili bir sezgiseldir.
        </p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {scoringFactors.map((f, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-border/60 pb-1.5 last:border-0">
              <span>
                <span className="font-medium">{f.factor}</span>
                <span className="text-muted-foreground"> — {f.explanation}</span>
              </span>
              <span className="tabular-nums text-muted-foreground shrink-0">+{f.points}</span>
            </li>
          ))}
        </ul>
        {article.classificationConfidence !== null && (
          <p className="mt-3 text-xs text-muted-foreground">
            Çalışma tipi sınıflandırma güveni: {Math.round(article.classificationConfidence * 100)}%
          </p>
        )}
      </details>

      <div className="mt-6 text-xs text-muted-foreground space-x-3">
        {article.pmid && <span>PMID: {article.pmid}</span>}
        {article.doi && <span>DOI: {article.doi}</span>}
        {article.pmcid && <span>PMCID: {article.pmcid}</span>}
      </div>
    </div>
  );
}

function SummarySection({
  title,
  content,
  emphasize = false,
}: {
  title: string;
  content?: string | null;
  emphasize?: boolean;
}) {
  if (!content) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">{title}</h3>
      <p className={emphasize ? "text-lg leading-relaxed font-medium" : "text-sm leading-relaxed"}>{content}</p>
    </div>
  );
}
