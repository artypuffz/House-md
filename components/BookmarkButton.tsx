"use client";

import { useState, useTransition } from "react";

export function BookmarkButton({
  articleId,
  initialBookmarked,
  size = "sm",
}: {
  articleId: string;
  initialBookmarked: boolean;
  size?: "sm" | "md";
}) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [pending, startTransition] = useTransition();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = !bookmarked;
    setBookmarked(next);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/articles/${articleId}/bookmark`, { method: "POST" });
        if (!res.ok) throw new Error();
      } catch {
        setBookmarked(!next);
      }
    });
  }

  const base =
    size === "sm"
      ? "px-2.5 py-1 text-xs"
      : "px-3 py-1.5 text-sm";

  return (
    <button
      onClick={toggle}
      disabled={pending}
      aria-pressed={bookmarked}
      className={`${base} rounded-md border font-medium transition-colors ${
        bookmarked
          ? "border-accent bg-accent/10 text-accent"
          : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
      }`}
    >
      {bookmarked ? "★ Kaydedildi" : "☆ Kaydet"}
    </button>
  );
}
