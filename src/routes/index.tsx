import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  MessageCircle,
  Search,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { StatCounter } from "@/components/shared/StatCounter";
import { ServiceCard } from "@/components/shared/ServiceCard";
import { ProjectCard } from "@/components/shared/ProjectCard";
import { CTASection } from "@/components/shared/CTASection";
import { services } from "@/data/services";
import { projects } from "@/data/projects";
import { industries, stats, homepageFaqs } from "@/data/misc";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";

import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, professionalServiceSchema, faqSchema } from "@/lib/seo";
import {
  getHomepageData,
  type HomepageTestimonial,
  type PublicTrustedBrand,
} from "@/features/public/public-content";

export const Route = createFileRoute("/")({
  loader: () => getHomepageData(),
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/",
      title: "Growavro — Build. Grow. Dominate Digitally.",
      description:
        "Growavro creates high-performance websites, mobile apps, SEO strategies, AI search optimization and business automation systems for ambitious brands worldwide.",
      type: "website",
    }),
    scripts: [jsonLd(professionalServiceSchema()), jsonLd(faqSchema(homepageFaqs))],
  }),
  component: Home,
});

const HOMEPAGE_SERVICES = [
  "website-development",
  "mobile-app-development",
  "seo",
  "ai-seo",
  "whatsapp-automation",
  "custom-admin-dashboard",
  "ecommerce-development",
  "website-maintenance",
];

const PROCESS = [
  { n: "01", title: "Discovery", body: "Deeply understand your business, users and goals." },
  { n: "02", title: "Research", body: "Analyse competitors, keywords, tech and opportunities." },
  { n: "03", title: "Strategy", body: "Blueprint the solution — features, stack, roadmap, KPIs." },
  { n: "04", title: "Design & Build", body: "Design in Figma, build in Next.js, ship every week." },
  { n: "05", title: "Test & Launch", body: "QA, performance, accessibility, and a clean launch." },
  {
    n: "06",
    title: "Grow & Maintain",
    body: "Ongoing SEO, updates and monthly performance reviews.",
  },
];

const TECH = {
  Frontend: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
  Backend: ["Node.js", "Express", "MongoDB", "REST APIs"],
  "Cloud & Services": [
    "Vercel",
    "AWS",
    "Cloudinary",
    "Firebase",
    "Google Analytics",
    "Search Console",
  ],
};

const PRICING = [
  {
    name: "Starter",
    priceFrom: "₹49,000",
    tagline: "Perfect for founders and local businesses launching online.",
    features: [
      "Custom marketing website",
      "Responsive on all devices",
      "On-page SEO setup",
      "Contact form & WhatsApp",
      "Analytics setup",
    ],
  },
  {
    name: "Growth",
    priceFrom: "₹1,49,000",
    tagline: "Growing brands that need SEO, content and automation working together.",
    highlighted: true,
    features: [
      "Everything in Starter",
      "SEO strategy & content plan",
      "AEO/GEO structured content",
      "Custom admin dashboard",
      "3 months of maintenance",
    ],
  },
  {
    name: "Custom Enterprise",
    priceFrom: "On request",
    tagline: "Bespoke web apps, ecommerce and international programs.",
    features: [
      "Custom web/mobile applications",
      "Multi-region ecommerce",
      "Dedicated project team",
      "SLA & priority support",
      "Continuous growth retainer",
    ],
  },
];

function Home() {
  const { testimonials, trustedBrands } = Route.useLoaderData();
  return (
    <SiteLayout>
      <Hero />
      <TrustedBy brands={trustedBrands} />
      <Stats />
      <Services />
      <AiSearchSection />
      <Solutions />
      <Process />
      <FeaturedProjects />
      <WhyGrowavro />
      <TechStack />
      <TestimonialCarousel testimonials={testimonials} />
      <Pricing />
      <FAQ />
      <CTASection />
    </SiteLayout>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 grid-dots opacity-40" />
      <div
        aria-hidden
        className="absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="container-page relative grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Web · App · SEO · AI Search · Automation
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl lg:text-[64px]"
          >
            Build Better.
            <br />
            Rank Higher.
            <br />
            <span className="text-gradient-brand">Grow Faster.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg"
          >
            Growavro creates high-performance websites, mobile apps, SEO strategies, AI search
            optimization and business automation systems that turn digital presence into measurable
            growth.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Button asChild variant="brand" size="xl">
              <Link to="/get-quote">
                Start Your Project
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link to="/services">Explore Our Services</Link>
            </Button>
          </motion.div>
          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-8 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-muted-foreground sm:grid-cols-4"
          >
            {["Free consultation", "Transparent pricing", "Global delivery", "Ongoing support"].map(
              (t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-brand" strokeWidth={3} />
                  {t}
                </li>
              ),
            )}
          </motion.ul>
        </div>

        <div className="lg:col-span-5">
          <HeroDashboard />
        </div>
      </div>
    </section>
  );
}

function HeroDashboard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.2 }}
      className="relative"
    >
      <div className="absolute -inset-4 rounded-3xl gradient-brand opacity-20 blur-2xl" />
      <div className="relative rounded-3xl border border-border bg-card p-5 shadow-elegant">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg gradient-brand text-brand-foreground">
              <BarChart3 className="h-4 w-4" />
            </div>
            <p className="font-semibold">Growth Overview</p>
          </div>
          <Badge variant="secondary" className="text-xs">
            Last 30 days
          </Badge>
        </div>

        {/* Metric cards */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <MetricCard
            icon={<TrendingUp className="h-4 w-4" />}
            label="Organic traffic"
            value="+184%"
            tone="brand"
          />
          <MetricCard
            icon={<Search className="h-4 w-4" />}
            label="Rank keywords"
            value="1,824"
            tone="ink"
          />
        </div>

        {/* Fake chart */}
        <div className="mt-4 rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Weekly traffic</p>
          <div className="mt-3 flex h-24 items-end gap-1.5">
            {[22, 30, 26, 40, 38, 52, 48, 62, 58, 74, 70, 88].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm bg-gradient-to-t from-brand/40 to-brand"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>

        {/* Project progress */}
        <div className="mt-4 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">CareClinic App</p>
            <span className="text-xs font-semibold text-brand-strong dark:text-brand">82%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-[82%] rounded-full gradient-brand" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Delivery in 6 days · Development phase
          </p>
        </div>
      </div>

      {/* Floating cards */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
        className="absolute -bottom-5 -left-4 hidden rounded-xl border border-border bg-card p-3 shadow-card sm:block lg:-left-8"
      >
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand/10 text-brand-strong dark:text-brand">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Page speed</p>
            <p className="text-sm font-bold">1.1s LCP</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "brand" | "ink";
}) {
  return (
    <div
      className={`rounded-xl border border-border p-3 ${tone === "brand" ? "bg-brand/10" : "bg-surface"}`}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={tone === "brand" ? "text-brand-strong dark:text-brand" : ""}>{icon}</span>
        {label}
      </div>
      <p className="mt-1 text-xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}

function TrustedBy({ brands }: { brands: PublicTrustedBrand[] }) {
  const visible = brands.filter((brand) => brand.active && brand.logoUrl);
  if (!visible.length) return null;
  const track = [...visible, ...visible];
  return (
    <section className="border-y bg-surface py-10">
      <div className="container-page">
        <p className="text-center text-sm text-muted-foreground">
          Trusted by startups, local businesses and growing brands.
        </p>
        <div className="trusted-logo-marquee mt-6" tabIndex={0} aria-label="Trusted companies">
          <div className="trusted-logo-track">
            {track.map((brand, index) => {
              const isDuplicate = index >= visible.length;
              const image = (
                <img
                  src={brand.logoUrl}
                  alt={brand.altText}
                  width={brand.logoWidth ?? 144}
                  height={brand.logoHeight ?? 40}
                  loading="lazy"
                  decoding="async"
                  className="h-10 max-w-36 shrink-0 object-contain grayscale transition hover:grayscale-0"
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
              );
              return brand.websiteUrl ? (
                <a
                  key={`${brand.id}-${index}`}
                  href={brand.websiteUrl}
                  target={brand.openInNewTab ? "_blank" : undefined}
                  rel={brand.openInNewTab ? "noreferrer noopener" : undefined}
                  className="trusted-logo-item"
                  aria-hidden={isDuplicate || undefined}
                  tabIndex={isDuplicate ? -1 : undefined}
                  aria-label={`${brand.name}${brand.openInNewTab ? " (opens in a new tab)" : ""}`}
                >
                  {image}
                </a>
              ) : (
                <span
                  key={`${brand.id}-${index}`}
                  className="trusted-logo-item"
                  aria-hidden={isDuplicate || undefined}
                >
                  {image}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function Stats() {
  return (
    <section className="py-16 sm:py-24">
      <div className="container-page">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-card p-6 text-center">
              <p className="text-4xl font-extrabold tracking-tight text-gradient-brand">
                <StatCounter value={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Services() {
  const featured = HOMEPAGE_SERVICES.map((slug) => services.find((s) => s.slug === slug)!).filter(
    Boolean,
  );
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            eyebrow="What we do"
            title="Complete digital solutions under one roof"
            description="From launch to growth, Growavro handles every layer of your digital presence — engineered together, delivered as one."
          />
          <Button asChild variant="outline">
            <Link to="/services">
              View all services <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((s) => (
            <ServiceCard key={s.slug} service={s} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AiSearchSection() {
  const surfaces = [
    "Google Search",
    "Google Maps",
    "Featured Snippets",
    "Voice Search",
    "ChatGPT",
    "Claude & Gemini",
    "AI Overviews",
    "Perplexity",
  ];
  return (
    <section className="relative overflow-hidden bg-primary py-20 text-primary-foreground sm:py-28">
      <div aria-hidden className="absolute inset-0 grid-dots opacity-30" />
      <div
        aria-hidden
        className="absolute right-0 top-0 h-96 w-96 rounded-full bg-brand/15 blur-3xl"
      />
      <div className="container-page relative grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand">
            <Sparkles className="h-3.5 w-3.5" /> AI Search Optimization
          </div>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Get Discovered <span className="text-gradient-brand">Everywhere</span> Your Customers
            Search
          </h2>
          <p className="mt-4 max-w-lg text-primary-foreground/70">
            The search era changed. Google, Maps, snippets, voice, ChatGPT, Perplexity, AI Overviews
            — we build a unified visibility program across every surface your buyers use.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-2 sm:max-w-md">
            {surfaces.map((s) => (
              <div
                key={s}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm"
              >
                <Check className="h-4 w-4 text-brand" strokeWidth={3} />
                {s}
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="brand" size="lg">
              <Link to="/services/$slug" params={{ slug: "ai-seo" }}>
                Explore AI SEO <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              title: "Traditional SEO",
              desc: "Rank organically on Google's blue links.",
              key: "SEO",
            },
            { title: "AEO", desc: "Own featured snippets, PAA and voice answers.", key: "AEO" },
            { title: "GEO", desc: "Get cited by AI Overviews and Perplexity.", key: "GEO" },
            { title: "LLMO", desc: "Be the brand ChatGPT, Claude and Gemini know.", key: "LLMO" },
          ].map((c) => (
            <div key={c.key} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <p className="font-display text-2xl font-extrabold text-gradient-brand">{c.key}</p>
              <p className="mt-2 text-sm font-semibold">{c.title}</p>
              <p className="mt-1 text-sm text-primary-foreground/60">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Solutions() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="Who we help"
          title="Solutions built for how you actually work"
          description="Every industry has its own patterns. We ship playbooks tailored to yours."
        />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {industries.map((i) => {
            const Icon = i.icon;
            return (
              <Link
                key={i.slug}
                to="/industries"
                className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-elegant"
              >
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand-strong dark:text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold">{i.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{i.blurb}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Process() {
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          eyebrow="How we work"
          title="A proven six-step process"
          description="Clear phases, weekly demos, and a delivery cadence you can actually plan around."
        />
        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PROCESS.map((p) => (
            <div
              key={p.n}
              className="relative overflow-hidden rounded-2xl border border-border bg-card p-6"
            >
              <p className="font-display text-5xl font-extrabold text-brand/20">{p.n}</p>
              <p className="mt-2 text-lg font-bold">{p.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedProjects() {
  const featured = projects.filter((p) => p.featured).slice(0, 3);
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading eyebrow="Selected work" title="Projects that pay back" />
          <Button asChild variant="outline">
            <Link to="/projects">
              All projects <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
      </div>
    </section>
  );
}

const WHY = [
  "Complete digital solutions under one roof",
  "Modern and scalable technology",
  "SEO-ready development",
  "AI search optimization built in",
  "Transparent communication",
  "On-time delivery",
  "Secure development practices",
  "Post-launch support",
  "India-friendly pricing",
  "Global-quality execution",
];

function WhyGrowavro() {
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
        <SectionHeading
          eyebrow="Why Growavro"
          title="A partner engineered for growth"
          description="We bring the technical depth of an agency and the ownership of an in-house team. That combination is why our clients stay for years."
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {WHY.map((w) => (
            <li
              key={w}
              className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm"
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full gradient-brand text-brand-foreground">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span className="font-medium">{w}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function TechStack() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="Modern stack"
          title="Built on the best-in-class"
          description="Every project is engineered on a stack our team knows deeply — chosen for speed, scale and long-term maintainability."
        />
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {Object.entries(TECH).map(([cat, items]) => (
            <div key={cat} className="rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
                {cat}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {items.map((t) => (
                  <Badge key={t} variant="secondary" className="font-medium">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TestimonialCarousel({ testimonials }: { testimonials: HomepageTestimonial[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!testimonials.length) return;
    if (paused) return;
    const id = setInterval(() => setI((v) => (v + 1) % testimonials.length), 5000);
    return () => clearInterval(id);
  }, [paused, testimonials.length]);

  if (!testimonials.length) return null;
  const t = testimonials[i];
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="Client stories"
          title="Loved by teams shipping real outcomes"
        />
        <div
          className="mt-12 mx-auto max-w-3xl"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="relative rounded-3xl border border-border bg-card p-6 shadow-card sm:p-10">
            <div className="flex items-center gap-1 text-brand">
              {Array.from({ length: t.rating }).map((_, k) => (
                <span key={k}>★</span>
              ))}
            </div>
            <blockquote className="mt-4 text-lg font-medium leading-relaxed sm:text-xl">
              “{t.quote}”
            </blockquote>
            <div className="mt-6 flex items-center gap-4">
              <div className="grid h-11 w-11 place-items-center rounded-full gradient-brand text-sm font-bold text-brand-foreground">
                {t.initials}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold">{t.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {t.role} · {t.company} · {t.country}
                </p>
              </div>
              <Badge variant="secondary" className="ml-auto hidden shrink-0 sm:inline-flex">
                {t.service}
              </Badge>
            </div>
            <div className="mt-6 flex items-center justify-between">
              <div className="flex gap-1.5">
                {testimonials.map((_, k) => (
                  <button
                    key={k}
                    aria-label={`Go to testimonial ${k + 1}`}
                    onClick={() => setI(k)}
                    className={`h-1.5 rounded-full transition-all ${
                      k === i ? "w-6 bg-brand" : "w-1.5 bg-muted"
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous"
                  onClick={() => setI((v) => (v - 1 + testimonials.length) % testimonials.length)}
                >
                  ‹
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next"
                  onClick={() => setI((v) => (v + 1) % testimonials.length)}
                >
                  ›
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="Engagement models"
          title="Flexible pricing, tailored to scope"
          description="Every engagement starts with a free consultation. Final pricing depends on your requirements — no hidden fees."
        />
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {PRICING.map((p) => (
            <div
              key={p.name}
              className={`relative flex flex-col rounded-2xl border p-8 ${
                p.highlighted
                  ? "border-brand bg-primary text-primary-foreground shadow-elegant"
                  : "border-border bg-card"
              }`}
            >
              {p.highlighted && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full gradient-brand px-3 py-1 text-xs font-bold text-brand-foreground">
                  Most popular
                </span>
              )}
              <p
                className={`text-sm font-semibold uppercase tracking-wider ${p.highlighted ? "text-brand" : "text-brand-strong dark:text-brand"}`}
              >
                {p.name}
              </p>
              <p className="mt-4 text-xs opacity-70">Starting from</p>
              <p className="text-4xl font-extrabold tracking-tight">{p.priceFrom}</p>
              <p
                className={`mt-2 text-sm ${p.highlighted ? "text-primary-foreground/70" : "text-muted-foreground"}`}
              >
                {p.tagline}
              </p>
              <ul className="mt-6 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                asChild
                variant={p.highlighted ? "brand" : "outline"}
                className={`mt-8 w-full ${p.highlighted ? "" : ""}`}
              >
                <Link to="/get-quote">Request Custom Estimate</Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section className="bg-surface py-20 sm:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-2">
        <SectionHeading
          eyebrow="FAQ"
          title="Answers to the questions we hear most"
          description="Still curious? Book a free consultation — we're happy to talk specifics."
        />
        <Accordion type="single" collapsible className="w-full">
          {homepageFaqs.map((f, i) => (
            <AccordionItem key={f.q} value={`item-${i}`}>
              <AccordionTrigger className="text-left text-base font-semibold">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
