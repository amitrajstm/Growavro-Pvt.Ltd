import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { CTASection } from "@/components/shared/CTASection";
import { industries } from "@/data/misc";
import { ArrowUpRight } from "lucide-react";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/solutions")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/solutions",
      title: "Solutions by Business Type — Growavro",
      description:
        "Tailored digital solutions for startups, local businesses, ecommerce, healthcare, education, real estate, restaurants, professional services and SaaS.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/solutions" },
        ]),
      ),
    ],
  }),
  component: SolutionsPage,
});

function SolutionsPage() {
  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Solutions by business type"
            title="A playbook for every industry we serve"
            description="Our engagements are shaped by how your business actually works — not by a one-size-fits-all template."
          />
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {industries.map((i) => {
            const Icon = i.icon;
            return (
              <Link
                key={i.slug}
                to="/industries"
                className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-elegant"
              >
                <div className="grid h-12 w-12 place-items-center rounded-xl gradient-brand text-brand-foreground shadow-elegant">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold">{i.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{i.blurb}</p>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong dark:text-brand">
                  See details <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      <CTASection />
    </SiteLayout>
  );
}
