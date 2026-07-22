import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { CTASection } from "@/components/shared/CTASection";
import { Check } from "lucide-react";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, aboutPageSchema, breadcrumbSchema } from "@/lib/seo";
import { getAboutTeamMembers } from "@/features/public/public-content";

const VALUES = [
  {
    title: "Client outcomes first",
    body: "Every roadmap decision optimises for the KPI you actually care about.",
  },
  {
    title: "Craft over shortcuts",
    body: "Fast, accessible, secure — non-negotiable, on every project.",
  },
  {
    title: "Transparent by default",
    body: "Weekly demos, open Slack channels, honest trade-off conversations.",
  },
  {
    title: "Own the outcome",
    body: "We don't just ship — we stay for the growth phase that comes after.",
  },
];

const TIMELINE = [
  { year: "2021", label: "Growavro founded in India with a two-person team." },
  { year: "2022", label: "First 25 projects shipped across India and Nepal." },
  { year: "2023", label: "Expanded to US and UK clients. SEO practice launched." },
  { year: "2024", label: "AI Search (AEO/GEO/LLMO) practice added." },
  { year: "2025", label: "100+ projects delivered across 5 countries." },
  { year: "2026", label: "Full-stack digital growth partner for global brands." },
];

export const Route = createFileRoute("/about")({
  loader: () => getAboutTeamMembers(),
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/about",
      title: "About Growavro — Global Digital Growth Agency",
      description:
        "Growavro is a global digital services company delivering web, app, SEO, AI search and automation solutions. Meet the team, story and values.",
    }),
    scripts: [
      jsonLd(aboutPageSchema("/about")),
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ]),
      ),
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const { team } = Route.useLoaderData();
  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="About Growavro"
              title="A digital growth partner — engineered for outcomes."
              description="We started Growavro because ambitious businesses deserve senior partners, not templated agencies. Five years later, we've shipped 100+ engagements across five countries and counting."
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                k: "Vision",
                v: "The go-to partner for ambitious brands entering the AI-search era.",
              },
              {
                k: "Mission",
                v: "Make world-class digital execution accessible to businesses of every size.",
              },
              { k: "Approach", v: "Senior teams, transparent process, measurable outcomes." },
            ].map((b) => (
              <div
                key={b.k}
                className="col-span-3 rounded-2xl border border-border bg-card p-5 sm:col-span-1"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
                  {b.k}
                </p>
                <p className="mt-2 text-sm">{b.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Core values</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <div key={v.title} className="rounded-2xl border border-border bg-card p-6">
                <div className="grid h-8 w-8 place-items-center rounded-lg gradient-brand text-brand-foreground">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </div>
                <p className="mt-4 font-bold">{v.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-24">
        <div className="container-page">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Our journey</h2>
          <ol className="mt-10 space-y-6 border-l-2 border-border pl-6">
            {TIMELINE.map((t) => (
              <li key={t.year} className="relative">
                <span className="absolute -left-7.75 top-1 h-3 w-3 rounded-full gradient-brand ring-4 ring-surface" />
                <p className="font-display text-xl font-extrabold text-gradient-brand">{t.year}</p>
                <p className="text-muted-foreground">{t.label}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page">
          <SectionHeading eyebrow="The team" title="Senior partners on every engagement" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((m) => (
              <div key={m.name} className="rounded-2xl border border-border bg-card p-6">
                <div className="grid h-14 w-14 place-items-center rounded-full gradient-brand text-lg font-bold text-brand-foreground">
                  {m.initials}
                </div>
                <p className="mt-4 font-bold">{m.name}</p>
                <p className="text-sm text-muted-foreground">{m.role}</p>
                <p className="mt-2 text-xs text-muted-foreground">{m.department || "Growavro"}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTASection />
    </SiteLayout>
  );
}
