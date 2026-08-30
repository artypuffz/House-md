"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function RegenerateSummaryButton({ articleId }: { articleId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function regenerate() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/articles/${articleId}/regenerate-summary`, { method: "POST" });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Bilinmeyen hata");
        }
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  }

  return (
    <div>
      <button
        onClick={regenerate}
        disabled={pending}
        className="px-3 py-1.5 text-xs rounded-md border border-border font-medium hover:border-foreground/30 transition-colors disabled:opacity-50"
      >
        {pending ? "Oluşturuluyor…" : "Özeti Yeniden Oluştur"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
