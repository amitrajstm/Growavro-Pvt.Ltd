export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: { name: string; role: string; initials: string };
  publishedAt: string;
  readingTime: string;
  cover: string;
  featured?: boolean;
  content: { heading?: string; body: string }[];
  faqs?: { q: string; a: string }[];
  tags: string[];
}

export const blogCategories = [
  "Website Development",
  "App Development",
  "SEO",
  "Local SEO",
  "AEO",
  "GEO",
  "LLMO",
  "AI SEO",
  "Business Automation",
  "Digital Growth",
];

export const posts: BlogPost[] = [
  {
    slug: "aeo-vs-geo-vs-llmo",
    title: "AEO vs GEO vs LLMO: The 2026 AI Search Playbook",
    excerpt:
      "AI Overviews, ChatGPT, Perplexity and voice search are changing how customers discover brands. Here's how AEO, GEO and LLMO fit together — and how to prepare.",
    category: "AI SEO",
    author: { name: "Aarav Shah", role: "Head of Search", initials: "AS" },
    publishedAt: "2026-05-14",
    readingTime: "9 min read",
    cover: "from-emerald-500/30 to-teal-500/20",
    featured: true,
    tags: ["AEO", "GEO", "LLMO", "AI Search"],
    content: [
      {
        heading: "The search landscape has changed",
        body: "Search used to be a page of ten blue links. In 2026, buyers get answers from AI Overviews, ChatGPT, Perplexity, Claude, Gemini and voice assistants — often without clicking anywhere. That means the surface you optimise for is no longer just Google's SERP.",
      },
      {
        heading: "What is AEO?",
        body: "Answer Engine Optimization is the practice of structuring content to win featured snippets, People Also Ask boxes, voice-search answers and any surface that returns a direct answer. The trick: lead with the answer, then support it.",
      },
      {
        heading: "What is GEO?",
        body: "Generative Engine Optimization is optimising for generative surfaces like Google AI Overviews and Perplexity. GEO rewards citation-worthy content — original statistics, quotes from named experts, and structured evidence that AI systems can lift.",
      },
      {
        heading: "What is LLMO?",
        body: "Large Language Model Optimization is optimising your brand knowledge inside ChatGPT, Claude, Gemini and other models. This is entity work: consistent facts, Wikidata presence, authoritative mentions, and structured data that models can learn from.",
      },
      {
        heading: "How they fit together",
        body: "Think of SEO as the base layer (organic rankings), AEO as the answer layer, GEO as the generative-SERP layer, and LLMO as the brand-knowledge layer. Skip any one and you'll leak visibility to competitors that don't.",
      },
    ],
    faqs: [
      {
        q: "Do I need all four?",
        a: "If your buyers use both Google and ChatGPT/Perplexity — yes, they compound.",
      },
      {
        q: "Which comes first?",
        a: "Fix technical SEO first, then layer AEO/GEO/LLMO on top of clean fundamentals.",
      },
    ],
  },
  {
    slug: "core-web-vitals-2026",
    title: "Core Web Vitals in 2026: What Actually Moves Revenue",
    excerpt:
      "INP replaced FID. LCP thresholds are tighter. Here's a pragmatic checklist for ecommerce and SaaS teams.",
    category: "SEO",
    author: { name: "Priya Iyer", role: "Performance Lead", initials: "PI" },
    publishedAt: "2026-04-22",
    readingTime: "7 min read",
    cover: "from-sky-500/30 to-indigo-500/20",
    tags: ["Core Web Vitals", "Performance", "SEO"],
    content: [
      {
        heading: "Why Core Web Vitals still matter",
        body: "CWV is a soft ranking signal, but it's a hard revenue signal: LCP under 2s consistently correlates with 15–30% higher conversion in our engagements.",
      },
      {
        heading: "LCP: the single biggest lever",
        body: "Optimise hero image weight, preload critical fonts, and cut render-blocking JS. On Next.js, prefer server components for above-the-fold content.",
      },
      {
        heading: "INP: measure early",
        body: "INP surfaces slow event handlers. Split heavy handlers, defer non-critical JS, and audit third-party tags — that's usually where INP goes to die.",
      },
    ],
  },
  {
    slug: "gbp-optimization-checklist",
    title: "The Google Business Profile Checklist That Wins Local Search",
    excerpt: "The 22 fields, signals and workflows we ship on every Growavro GBP engagement.",
    category: "Local SEO",
    author: { name: "Sam Karki", role: "Local SEO Lead", initials: "SK" },
    publishedAt: "2026-03-30",
    readingTime: "6 min read",
    cover: "from-amber-500/30 to-orange-500/20",
    tags: ["Local SEO", "GBP", "Maps"],
    content: [
      {
        heading: "Complete your profile — properly",
        body: "Categories, services, attributes, opening hours, description, photos, videos and Q&A. Missing any of these is a ranking tax.",
      },
      {
        heading: "Build a review engine",
        body: "Post-purchase automations that ask happy customers for reviews compound into local dominance.",
      },
    ],
  },
  {
    slug: "mvp-in-8-weeks",
    title: "Shipping a Real SaaS MVP in 8 Weeks",
    excerpt: "How we scope, design and build MVPs founders can actually raise or sell against.",
    category: "App Development",
    author: { name: "Aarav Shah", role: "Head of Search", initials: "AS" },
    publishedAt: "2026-03-12",
    readingTime: "8 min read",
    cover: "from-violet-500/30 to-fuchsia-500/20",
    tags: ["MVP", "SaaS", "Startups"],
    content: [
      {
        heading: "Cut features ruthlessly",
        body: "An MVP is one loop working end-to-end, not a small version of the full product.",
      },
      {
        heading: "Design fast, but design",
        body: "Skipping design costs more than doing it. We ship in Figma inside week two.",
      },
    ],
  },
  {
    slug: "whatsapp-automation-guide",
    title: "WhatsApp Automation: A Practical Guide for SMBs",
    excerpt:
      "How to turn WhatsApp into a 24/7 lead-capture and sales channel — without spamming customers.",
    category: "Business Automation",
    author: { name: "Neha Rao", role: "Automation Lead", initials: "NR" },
    publishedAt: "2026-02-18",
    readingTime: "6 min read",
    cover: "from-emerald-500/30 to-lime-500/20",
    tags: ["WhatsApp", "Automation"],
    content: [
      {
        heading: "Start with routing",
        body: "Route new WhatsApp inquiries to a lead qualification flow — capture name, service and budget in three messages.",
      },
      {
        heading: "Sync to your CRM",
        body: "Push qualified leads into HubSpot/Zoho automatically. Manual copy-paste is where deals die.",
      },
    ],
  },
  {
    slug: "startup-website-that-converts",
    title: "The Startup Website That Actually Converts",
    excerpt:
      "A tested structure for early-stage SaaS and services websites, based on 100+ launches.",
    category: "Website Development",
    author: { name: "Priya Iyer", role: "Performance Lead", initials: "PI" },
    publishedAt: "2026-01-24",
    readingTime: "7 min read",
    cover: "from-cyan-500/30 to-blue-500/20",
    tags: ["Conversion", "Startups"],
    content: [
      {
        heading: "Above the fold is 80% of the job",
        body: "Value prop, proof, primary CTA. That's it. Everything below the fold is support.",
      },
      {
        heading: "Proof beats claims",
        body: "Real numbers, real logos, real quotes. Vague trust language reads as noise.",
      },
    ],
  },
];

export function getPost(slug: string) {
  return posts.find((p) => p.slug === slug);
}
