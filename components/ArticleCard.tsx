import Link from "next/link";
import type { ArticleCardDTO } from "@/lib/queries";
import {
  ARTICLE_TYPE_LABELS,
  IMPORTANCE_LABEL_META,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  OUTCOME_TYPE_LABELS,
  EARLY_STOPPING_REASON_LABELS,
  formatDateTr,
} from "@/lib/display";
import { BookmarkButton } from "./BookmarkButton";
import { ReadToggle } from "./ReadToggle";

export function ArticleCard({ article }: { article: ArticleCardDTO }) {
  const importance = IMPORTANCE_LABEL_META[article.importanceLabel];
  const statusMeta = STATUS_LABELS[article.status];
  const typeLabel = ARTICLE_TYPE_LABELS[article.articleType] ?? article.articleType;
  const outcomeMeta = OUTCOME_TYPE_LABELS[article.outcomeType];
  const isCautionaryStop = article.wasStoppedEarly && article.stoppedEarlyReason !== "FUTILITY";

  return (
    <article className="group rounded-lg border border-border bg-surface p-4 sm:p-5 hover:border-foreground/20 transition-colors">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        {importance && (
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${importance.badgeClass}`}>
            {importance.text}
          </span>
        )}
        {statusMeta && (
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${statusMeta.className}`}>
            {statusMeta.text}
          </span>
        )}
        {!article.isRead && <span className="w-2 h-2 rounded-full bg-accent" title="Okunmadı" />}
      </div>

      <Link href={`/article/${article.id}`} className="block">
        <h3 className="text-base sm:text-[17px] font-semibold leading-snug group-hover:text-accent transition-colors">
          {article.title}
        </h3>
      </Link>

      <p className="mt-1.5 text-sm text-muted-foreground">
        <span className="font-medium">{article.journal}</span>
        {article.specialties.length > 0 && (
          <>
            {" · "}
            {article.specialties
              .slice(0, 3)
              .map((s) => s.name)
              .join(", ")}
          </>
        )}
        {" · "}
        {typeLabel}
        {" · "}
        {formatDateTr(new Date(article.canonicalPublicationDate))}
      </p>

      {article.bottomLine && (
        <p className="mt-2.5 text-sm leading-relaxed line-clamp-3">
          <span className="font-medium">Özet: </span>
          {article.bottomLine}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {article.sourceType && (
          <span className="text-[11px] text-muted-foreground border border-border rounded px-1.5 py-0.5">
            {SOURCE_TYPE_LABELS[article.sourceType]}
          </span>
        )}
        <span className="text-[11px] text-muted-foreground">Önem puanı: {Math.round(article.importanceScore)}/100</span>
        {article.outcomeType === "SURROGATE" && outcomeMeta && (
          <span
            className={`text-[11px] border rounded px-1.5 py-0.5 ${outcomeMeta.className}`}
            title={outcomeMeta.description}
          >
            ⚠ {outcomeMeta.text}
          </span>
        )}
        {isCautionaryStop && (
          <span
            className="text-[11px] border border-amber-600/30 text-amber-700 dark:text-amber-400 rounded px-1.5 py-0.5"
            title={`Çalışma ${EARLY_STOPPING_REASON_LABELS[article.stoppedEarlyReason ?? "UNSPECIFIED"]}.`}
          >
            ⚠ Erken durduruldu
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 pt-3 border-t border-border">
        <Link
          href={`/article/${article.id}`}
          className="px-2.5 py-1 text-xs rounded-md border border-border font-medium hover:border-foreground/30 transition-colors"
        >
          Detay
        </Link>
        {article.pubmedUrl && (
          <a
            href={article.pubmedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 text-xs rounded-md border border-border font-medium hover:border-foreground/30 transition-colors"
          >
            PubMed
          </a>
        )}
        {article.publisherUrl && (
          <a
            href={article.publisherUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 text-xs rounded-md border border-border font-medium hover:border-foreground/30 transition-colors"
          >
            Yayıncı
          </a>
        )}
        <BookmarkButton articleId={article.id} initialBookmarked={article.isBookmarked} />
        <ReadToggle articleId={article.id} initialRead={article.isRead} />
      </div>
    </article>
  );
}
