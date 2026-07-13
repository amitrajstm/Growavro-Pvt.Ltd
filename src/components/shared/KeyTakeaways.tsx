import { Check } from "lucide-react";

interface KeyTakeawaysProps {
  items: string[];
  heading?: string;
  className?: string;
}

/**
 * Compact "key takeaways" list rendered near the top of long articles.
 * Helps scan-readers and improves surface area for AI overviews.
 */
export function KeyTakeaways({ items, heading = "Key takeaways", className }: KeyTakeawaysProps) {
  if (items.length === 0) return null;
  return (
    <aside
      className={`rounded-2xl border border-border bg-surface p-6 dark:bg-surface-muted ${className ?? ""}`}
      aria-labelledby="key-takeaways-heading"
    >
      <p
        id="key-takeaways-heading"
        className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand"
      >
        {heading}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} aria-hidden />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
