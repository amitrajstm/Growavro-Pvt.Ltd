import { Link } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";

export interface BreadcrumbEntry {
  name: string;
  /** Route path. Omit on the current page. */
  path?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbEntry[];
  className?: string;
}

/**
 * Accessible breadcrumb navigation. Renders as a semantic <nav> with an
 * aria-label, ordered list, and clickable links for every ancestor.
 * The last item is treated as the current page (aria-current="page").
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  const trail: BreadcrumbEntry[] = [{ name: "Home", path: "/" }, ...items];

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
        {trail.map((item, i) => {
          const isLast = i === trail.length - 1;
          return (
            <li key={`${item.name}-${i}`} className="flex items-center gap-1.5">
              {i > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                  aria-hidden
                />
              )}
              {isLast || !item.path ? (
                <span className="font-medium text-foreground" aria-current="page">
                  {i === 0 ? <Home className="h-3.5 w-3.5" aria-hidden /> : item.name}
                </span>
              ) : (
                <Link
                  to={item.path}
                  className="inline-flex items-center gap-1 rounded transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                >
                  {i === 0 ? <Home className="h-3.5 w-3.5" aria-hidden /> : item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
