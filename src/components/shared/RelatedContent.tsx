import type { ReactNode } from "react";

interface RelatedContentProps {
  heading?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Section wrapper for "Related articles / projects / services" grids.
 * Keeps spacing and headings consistent across detail pages.
 */
export function RelatedContent({
  heading = "Related",
  description,
  children,
  className,
}: RelatedContentProps) {
  return (
    <section className={className ?? "bg-surface py-16 sm:py-24"}>
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
            {description && <p className="mt-2 text-muted-foreground">{description}</p>}
          </div>
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
