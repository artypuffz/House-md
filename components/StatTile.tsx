const ACCENT_CLASSES: Record<string, string> = {
  red: "text-red-600 dark:text-red-400",
  amber: "text-amber-600 dark:text-amber-400",
  default: "text-foreground",
};

export function StatTile({
  label,
  value,
  accent = "default",
}: {
  label: string;
  value: number;
  accent?: "red" | "amber" | "default";
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <div className={`text-2xl font-bold tabular-nums ${ACCENT_CLASSES[accent]}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}
