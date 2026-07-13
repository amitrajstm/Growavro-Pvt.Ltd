import { Check } from "lucide-react";

export interface ServiceFact {
  label: string;
  value: string | string[];
}

interface ServiceFactsProps {
  facts: ServiceFact[];
  className?: string;
}

/**
 * Compact "at-a-glance" facts panel used on service detail pages.
 * Renders each fact with a label + one or more values.
 */
export function ServiceFacts({ facts, className }: ServiceFactsProps) {
  if (facts.length === 0) return null;
  return (
    <dl
      className={`grid gap-4 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2 lg:grid-cols-3 ${className ?? ""}`}
    >
      {facts.map((f) => (
        <div key={f.label}>
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {f.label}
          </dt>
          <dd className="mt-1.5 text-sm">
            {Array.isArray(f.value) ? (
              <ul className="space-y-1">
                {f.value.map((v) => (
                  <li key={v} className="flex items-start gap-1.5">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand"
                      strokeWidth={3}
                      aria-hidden
                    />
                    <span>{v}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="font-medium">{f.value}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
