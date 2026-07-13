/**
 * Inline JSON-LD component. Prefer emitting JSON-LD via a route's head()
 * scripts array (see `jsonLd()` in src/lib/seo.ts) — that keeps the schema
 * server-rendered and out of the React tree. This component is a fallback
 * for cases where you need to attach JSON-LD from inside a component body.
 *
 * The output is a single <script type="application/ld+json"> with the
 * serialized payload. React renders script children as text, so this is
 * safe and does not trigger hydration errors.
 */
export interface StructuredDataProps {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}
