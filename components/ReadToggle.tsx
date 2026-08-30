"use client";

import { useState, useTransition } from "react";

export function ReadToggle({
  articleId,
  initialRead,
}: {
  articleId: string;
  initialRead: boolean;
}) {
  const [isRead, setIsRead] = useState(initialRead);
  const [pending, startTransition] = useTransition();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = !isRead;
    setIsRead(next);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/articles/${articleId}/read-status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: next }),
        });
        if (!res.ok) throw new Error();
      } catch {
        setIsRead(!next);
      }
    });
  }

  return (
    <button
      onClick={toggle}
      disabled={pending}
      aria-pressed={isRead}
      className={`px-2.5 py-1 text-xs rounded-md border font-medium transition-colors ${
        isRead
          ? "border-border text-muted-foreground hover:text-foreground"
          : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
      }`}
    >
      {isRead ? "✓ Okundu" : "Okunmadı olarak işaretli"}
    </button>
  );
}
