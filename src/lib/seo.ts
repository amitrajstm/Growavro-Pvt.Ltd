/**
 * SEO helpers for TanStack Start route head() options.
 *
 * Design goals
 *  - single source of truth for canonical + og:url + twitter tags
 *  - safe when VITE_SITE_URL is unset (returns relative URLs so crawlers
 *    resolve against the current host)
 *  - no duplicate tags: meta entries dedupe by name/property in TanStack,
 *    links do NOT dedupe — so canonical is only emitted here (never in __root)
 *  - JSON-LD is emitted via the head().scripts array
 */

const RAW_SITE_URL = (import.meta.env.VITE_SITE_URL ?? "").trim();
const SITE_URL = RAW_SITE_URL.replace(/\/+$/, "");
const DEFAULT_OG_IMAGE = (import.meta.env.VITE_SITE_OG_IMAGE ?? "").trim();

export const SITE_NAME = "Growavro";
export const TWITTER_HANDLE = "@growavro";

/** Return an absolute URL when VITE_SITE_URL is configured, otherwise the
 *  relative path — both are valid canonical/og:url values. */
export function absoluteUrl(path: string): string {
  if (!path.startsWith("/")) path = `/${path}`;
  return SITE_URL ? `${SITE_URL}${path}` : path;
}

export function resolveImage(image?: string): string | undefined {
  const img = image ?? DEFAULT_OG_IMAGE;
  if (!img) return undefined;
  if (/^https?:\/\//i.test(img)) return img;
  return absoluteUrl(img);
}

export type MetaEntry =
  { title: string } | { name: string; content: string } | { property: string; content: string };

export type LinkEntry = { rel: string; href: string; [k: string]: unknown };

export type ScriptEntry = {
  type: string;
  children: string;
  [k: string]: unknown;
};

export interface SeoOptions {
  path: string;
  title: string;
  description: string;
  image?: string;
  type?: "website" | "article" | "profile";
  noindex?: boolean;
}

/** Build the shared meta + links entries for a public route. */
export function buildSeo(opts: SeoOptions): {
  meta: MetaEntry[];
  links: LinkEntry[];
} {
  const url = absoluteUrl(opts.path);
  const image = resolveImage(opts.image);
  const type = opts.type ?? "website";

  const meta: MetaEntry[] = [
    { title: opts.title },
    { name: "description", content: opts.description },
    { property: "og:title", content: opts.title },
    { property: "og:description", content: opts.description },
    { property: "og:url", content: url },
    { property: "og:type", content: type },
    { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
    { name: "twitter:title", content: opts.title },
    { name: "twitter:description", content: opts.description },
  ];

  if (image) {
    meta.push({ property: "og:image", content: image });
    meta.push({ name: "twitter:image", content: image });
  }

  if (opts.noindex) {
    meta.push({ name: "robots", content: "noindex,nofollow" });
  }

  // Canonical belongs ONLY on leaf routes (never __root) to avoid duplicates.
  const links: LinkEntry[] = opts.noindex ? [] : [{ rel: "canonical", href: url }];

  return { meta, links };
}

/** Build a "not found" head payload used by dynamic routes when the loader
 *  throws notFound(). Ensures crawlers do not index invalid slugs. */
export function notFoundHead(entity: string) {
  return {
    meta: [
      { title: `${entity} not found — ${SITE_NAME}` },
      { name: "robots", content: "noindex,nofollow" },
    ] as MetaEntry[],
  };
}

/** Serialize a JSON-LD payload into a head().scripts entry. */
export function jsonLd(
  payload: Record<string, unknown> | Array<Record<string, unknown>>,
): ScriptEntry {
  return {
    type: "application/ld+json",
    // JSON.stringify handles escaping; there's no user input in these payloads.
    children: JSON.stringify(payload),
  };
}

// -------- schema helpers (all TypeScript-typed) --------

export function organizationSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL || undefined,
    logo: resolveImage("/favicon.ico"),
    sameAs: ["https://twitter.com/growavro", "https://www.linkedin.com/company/growavro"],
  };
}

export function websiteSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL || "/",
  };
}

export function professionalServiceSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: SITE_NAME,
    url: SITE_URL || "/",
    description:
      "Growavro creates high-performance websites, mobile apps, SEO strategies, AI search optimization and business automation systems for ambitious brands worldwide.",
    areaServed: ["India", "United States", "United Kingdom", "Canada", "Australia", "Global"],
    serviceType: [
      "Website Development",
      "App Development",
      "SEO",
      "Local SEO",
      "AEO",
      "GEO",
      "LLMO",
      "AI Search Optimization",
      "Business Automation",
    ],
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbSchema(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface ServiceSchemaInput {
  name: string;
  description: string;
  path: string;
  category?: string;
}

export function serviceSchema(s: ServiceSchemaInput): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.name,
    description: s.description,
    url: absoluteUrl(s.path),
    provider: { "@type": "Organization", name: SITE_NAME },
    category: s.category,
  };
}

export interface ArticleSchemaInput {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified?: string;
  authorName: string;
  image?: string;
}

export function articleSchema(a: ArticleSchemaInput): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: a.title,
    description: a.description,
    mainEntityOfPage: absoluteUrl(a.path),
    datePublished: a.datePublished,
    dateModified: a.dateModified ?? a.datePublished,
    author: { "@type": "Person", name: a.authorName },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: resolveImage("/favicon.ico") ?? "" },
    },
    image: a.image ? resolveImage(a.image) : undefined,
  };
}

export function faqSchema(items: { q: string; a: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function contactPageSchema(path: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${SITE_NAME}`,
    url: absoluteUrl(path),
  };
}

export function aboutPageSchema(path: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `About ${SITE_NAME}`,
    url: absoluteUrl(path),
  };
}

export function caseStudySchema(a: {
  title: string;
  description: string;
  path: string;
  client: string;
  datePublished?: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    mainEntityOfPage: absoluteUrl(a.path),
    about: { "@type": "Organization", name: a.client },
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME },
    datePublished: a.datePublished,
  };
}
