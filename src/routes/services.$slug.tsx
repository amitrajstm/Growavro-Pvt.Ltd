import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { services, getService, type Service } from "@/data/services";
import { projects } from "@/data/projects";
import { ProjectCard } from "@/components/shared/ProjectCard";
import { CTASection } from "@/components/shared/CTASection";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { FAQSection } from "@/components/shared/FAQSection";
import { ServiceFacts } from "@/components/shared/ServiceFacts";
import { publicPageHeaders } from "@/lib/http-cache";
import {
  buildSeo,
  jsonLd,
  notFoundHead,
  breadcrumbSchema,
  serviceSchema,
  faqSchema,
} from "@/lib/seo";

export const Route = createFileRoute("/services/$slug")({
  headers: publicPageHeaders,
  loader: ({ params }): { slug: string } => {
    const service = getService(params.slug);
    if (!service) throw notFound();
    return { slug: params.slug };
  },
  head: ({ params }) => {
    const service = getService(params.slug);
    if (!service) return notFoundHead("Service");
    const path = `/services/${params.slug}`;
    return {
      ...buildSeo({
        path,
        title: `${service.title} — Growavro`,
        description: service.short,
        type: "website",
      }),
      scripts: [
        jsonLd(
          serviceSchema({
            name: service.title,
            description: service.short,
            path,
            category: service.category,
          }),
        ),
        jsonLd(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Services", path: "/services" },
            { name: service.title, path },
          ]),
        ),
        ...(service.faqs.length ? [jsonLd(faqSchema(service.faqs))] : []),
      ],
    };
  },
  component: ServiceDetail,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-32 text-center">
        <h1 className="text-3xl font-bold">Service not found</h1>
        <p className="mt-3 text-muted-foreground">
          That service doesn't exist. Explore what we do below.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/services">Back to services</Link>
        </Button>
      </div>
    </SiteLayout>
  ),
});

function ServiceDetail() {
  const { slug } = Route.useLoaderData();
  const service = getService(slug) as Service;
  const Icon = service.icon;
  const related = services
    .filter((s) => s.slug !== service.slug && s.category === service.category)
    .slice(0, 3);
  const relatedProjects = projects
    .filter((p) =>
      p.services.some((s) => s.toLowerCase().includes(service.title.split(" ")[0].toLowerCase())),
    )
    .slice(0, 3);

  return (
    <SiteLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div aria-hidden className="absolute inset-0 grid-dots opacity-40" />
        <div className="container-page relative py-16 sm:py-24">
          <Breadcrumbs
            className="mb-6"
            items={[{ name: "Services", path: "/services" }, { name: service.title }]}
          />
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
            {service.category}
          </p>
          <div className="mt-4 flex items-start gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl gradient-brand text-brand-foreground shadow-elegant">
              <Icon className="h-6 w-6" />
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{service.title}</h1>
          </div>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">{service.short}</p>
          <p className="mt-2 max-w-2xl text-base font-medium">
            <span className="text-brand-strong dark:text-brand">Outcome — </span>
            {service.benefit}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="brand" size="lg">
              <Link to="/contact">
                Book a Free Consultation <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/get-quote">Get a Quote</Link>
            </Button>
          </div>

          <ServiceFacts
            className="mt-12"
            facts={[
              { label: "Category", value: service.category },
              { label: "Best for", value: service.industries.slice(0, 4) },
              { label: "Core deliverables", value: service.deliverables.slice(0, 4) },
            ]}
          />
        </div>
      </section>

      {/* Problems / Features */}
      <section className="py-16 sm:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Problems we solve</h2>
            <ul className="mt-6 space-y-3">
              {service.problems.map((p) => (
                <li
                  key={p}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm"
                >
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-destructive" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Key features</h2>
            <ul className="mt-6 space-y-3">
              {service.features.map((f) => (
                <li
                  key={f}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Deliverables + Tech */}
      <section className="bg-surface py-16 sm:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-bold">Deliverables</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              {service.deliverables.map((d) => (
                <li key={d} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={3} /> {d}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-bold">Technologies</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {service.technologies.map((t) => (
                <Badge key={t} variant="secondary">
                  {t}
                </Badge>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-bold">Best for</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {service.industries.map((i) => (
                <Badge key={i} variant="outline">
                  {i}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </section>

      {relatedProjects.length > 0 && (
        <section className="py-16 sm:py-24">
          <div className="container-page">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Related projects</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {relatedProjects.map((p) => (
                <ProjectCard key={p.slug} project={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      <FAQSection
        items={service.faqs}
        eyebrow="FAQs"
        heading="Frequently asked"
        description="Everything else, in plain words."
      />

      {related.length > 0 && (
        <section className="py-16 sm:py-24">
          <div className="container-page">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Related services</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  to="/services/$slug"
                  params={{ slug: r.slug }}
                  className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-6 transition hover:border-brand/40 hover:shadow-elegant"
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand-strong dark:text-brand">
                    <r.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{r.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{r.short}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </SiteLayout>
  );
}
