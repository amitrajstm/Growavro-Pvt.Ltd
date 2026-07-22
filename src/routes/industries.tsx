import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { CTASection } from "@/components/shared/CTASection";
import { industries } from "@/data/misc";
import { services } from "@/data/services";
import { Check } from "lucide-react";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/industries")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/industries",
      title: "Industries We Serve — Growavro Digital Agency",
      description:
        "Growavro serves startups, local businesses, ecommerce, healthcare, education, real estate, restaurants, professional services and SaaS with tailored digital growth.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Industries", path: "/industries" },
        ]),
      ),
    ],
  }),
  component: IndustriesPage,
});

function IndustriesPage() {
  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Industries"
            title="Nine industries. One team that speaks each of their languages."
            description="Each engagement is shaped by the patterns, compliance and buying journeys of your industry."
          />
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page space-y-12">
          {industries.map((i, idx) => {
            const Icon = i.icon;
            const suggested = services.filter((_, si) => (si + idx) % 3 === 0).slice(0, 4);
            return (
              <div
                key={i.slug}
                className="grid gap-8 rounded-3xl border border-border bg-card p-6 sm:p-10 lg:grid-cols-3"
              >
                <div>
                  <div className="grid h-12 w-12 place-items-center rounded-xl gradient-brand text-brand-foreground shadow-elegant">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 text-2xl font-bold tracking-tight">{i.title}</h2>
                  <p className="mt-3 text-muted-foreground">{i.blurb}</p>
                </div>
                <div className="lg:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
                    Services we typically ship
                  </p>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {suggested.map((s) => (
                      <li key={s.slug}>
                        <Link
                          to="/services/$slug"
                          params={{ slug: s.slug }}
                          className="group flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-sm transition hover:border-brand/40"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} />
                          <span>
                            <span className="font-semibold">{s.title}</span>
                            <span className="mt-1 block text-muted-foreground">{s.short}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <CTASection />
    </SiteLayout>
  );
}
