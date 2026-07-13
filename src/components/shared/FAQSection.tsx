import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export interface FAQItem {
  q: string;
  a: string;
}

interface FAQSectionProps {
  items: FAQItem[];
  heading?: string;
  eyebrow?: string;
  description?: string;
  className?: string;
  /** Renders headings/spacing appropriate for a full page section. */
  variant?: "section" | "inline";
}

/**
 * Reusable FAQ block backed by shadcn Accordion (Radix under the hood, so
 * keyboard navigation and ARIA roles are handled for us).
 *
 * FAQPage JSON-LD is emitted from the route's head() via faqSchema() so
 * the schema stays server-rendered and hydration-safe — this component
 * only renders the visible markup.
 */
export function FAQSection({
  items,
  heading = "Frequently asked",
  eyebrow,
  description,
  className,
  variant = "section",
}: FAQSectionProps) {
  if (items.length === 0) return null;

  if (variant === "inline") {
    return (
      <div className={className}>
        {heading && <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>}
        <Accordion type="single" collapsible className="mt-6">
          {items.map((f, i) => (
            <AccordionItem key={f.q} value={`faq-${i}`}>
              <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    );
  }

  return (
    <section className={className ?? "bg-surface py-16 sm:py-24"}>
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div>
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
          {description && <p className="mt-3 text-muted-foreground">{description}</p>}
        </div>
        <Accordion type="single" collapsible>
          {items.map((f, i) => (
            <AccordionItem key={f.q} value={`faq-${i}`}>
              <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
