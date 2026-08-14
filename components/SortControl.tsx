"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function SortControl({
  currentSort,
  unreadOnly,
}: {
  currentSort: string;
  unreadOnly: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null) params.delete(key);
    else params.set(key, value);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <label className="flex items-center gap-1.5 text-muted-foreground">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(e) => updateParam("unread", e.target.checked ? "1" : null)}
          className="rounded border-border accent-[var(--accent)]"
        />
        Sadece okunmamış
      </label>
      <select
        value={currentSort}
        onChange={(e) => updateParam("sort", e.target.value)}
        className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm"
        aria-label="Sıralama"
      >
        <option value="importance">Önem sırası</option>
        <option value="newest">En yeni</option>
        <option value="specialty">Dergiye göre</option>
      </select>
    </div>
  );
}
