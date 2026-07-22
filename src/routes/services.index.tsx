import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { ServiceCard } from "@/components/shared/ServiceCard";
import { CTASection } from "@/components/shared/CTASection";
import { services, serviceCategories, type ServiceCategory } from "@/data/services";
import { Button } from "@/components/ui/button";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/services/")({
  headers: publicPageHeaders,
  head: () => ({
    ...buildSeo({
      path: "/services",
      title: "Digital Services — Web, App, SEO & AI Search | Growavro",
      description:
        "Web, App, SEO, Local SEO, AEO, GEO, LLMO, AI search optimization, business automation, infrastructure and maintenance — Growavro's full digital service stack.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ]),
      ),
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  const [filter, setFilter] = useState<ServiceCategory | "All">("All");
  const list = filter === "All" ? services : services.filter((s) => s.category === filter);

  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Our services"
            title="Everything your digital growth needs — engineered together"
            description="Twenty-three services, one team, one roadmap. Filter by category to explore what you need."
          />
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="container-page">
          <div className="flex flex-wrap gap-2">
            {(["All", ...serviceCategories] as const).map((c) => (
              <Button
                key={c}
                size="sm"
                variant={filter === c ? "brand" : "outline"}
                onClick={() => setFilter(c as ServiceCategory | "All")}
              >
                {c}
              </Button>
            ))}
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => (
              <ServiceCard key={s.slug} service={s} />
            ))}
          </div>

          {list.length === 0 && (
            <p className="mt-10 text-center text-muted-foreground">
              No services in this category yet.
            </p>
          )}
        </div>
      </section>

      <CTASection />
    </SiteLayout>
  );
}
