import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { CTASection } from "@/components/shared/CTASection";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProjectCard } from "@/components/shared/ProjectCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { RelatedContent } from "@/components/shared/RelatedContent";
import { publicPageHeaders } from "@/lib/http-cache";
import { buildSeo, jsonLd, notFoundHead, breadcrumbSchema, caseStudySchema } from "@/lib/seo";
import { getProjectDetailData } from "@/features/public/public-content";

export const Route = createFileRoute("/projects/$slug")({
  headers: publicPageHeaders,
  loader: async ({ params }) => {
    const data = await getProjectDetailData({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return notFoundHead("Project");
    const { project } = loaderData;
    const path = `/projects/${params.slug}`;
    const description = `${project.title} for ${project.client}. ${project.result}.`;
    return {
      ...buildSeo({
        path,
        title: `${project.title} - Growavro Case Study`,
        description,
        type: "article",
      }),
      scripts: [
        jsonLd(
          caseStudySchema({ title: project.title, description, path, client: project.client }),
        ),
        jsonLd(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Projects", path: "/projects" },
            { name: project.title, path },
          ]),
        ),
      ],
    };
  },
  component: ProjectDetail,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-32 text-center">
        <h1 className="text-3xl font-bold">Project not found</h1>
        <p className="mt-3 text-muted-foreground">
          That case study does not exist or is not currently published.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/projects">Back to projects</Link>
        </Button>
      </div>
    </SiteLayout>
  ),
});

function ProjectDetail() {
  const { project, related } = Route.useLoaderData();

  return (
    <SiteLayout>
      <section className={`relative overflow-hidden bg-gradient-to-br ${project.cover}`}>
        <div aria-hidden className="absolute inset-0 grid-dots opacity-30" />
        <div className="container-page relative py-16 sm:py-24">
          <Breadcrumbs
            className="mb-6"
            items={[{ name: "Projects", path: "/projects" }, { name: project.title }]}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider">
            <Badge variant="secondary">{project.industry}</Badge>
            <span className="text-muted-foreground">{project.country}</span>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {project.title}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            {project.client} · {project.result}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {project.services.map((s) => (
              <Badge key={s} variant="outline" className="bg-background">
                {s}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-3">
          <div className="space-y-10 lg:col-span-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">The challenge</h2>
              <p className="mt-4 text-muted-foreground">{project.challenge}</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Our solution</h2>
              <p className="mt-4 text-muted-foreground">{project.solution}</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Features developed</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {project.features.map((f) => (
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
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Project timeline</h2>
              <ol className="mt-6 space-y-4 border-l-2 border-border pl-6">
                {project.timeline.map((t, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full gradient-brand ring-4 ring-background" />
                    <p className="font-semibold">{t.phase}</p>
                    <p className="text-sm text-muted-foreground">{t.date}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
                Results
              </p>
              <div className="mt-4 space-y-4">
                {project.stats.map((s) => (
                  <div key={s.label}>
                    <p className="text-3xl font-extrabold tracking-tight text-gradient-brand">
                      {s.value}
                    </p>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
                Technologies
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {project.technologies.map((t) => (
                  <Badge key={t} variant="secondary">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
            {project.testimonial && (
              <div className="rounded-2xl border border-border bg-primary p-6 text-primary-foreground">
                <p className="text-brand">*****</p>
                <blockquote className="mt-3 text-sm leading-relaxed">
                  "{project.testimonial.review}"
                </blockquote>
                <p className="mt-4 text-sm font-semibold">{project.testimonial.clientName}</p>
                <p className="text-xs text-primary-foreground/70">
                  {project.testimonial.clientRole}
                </p>
              </div>
            )}
            <Button asChild variant="brand" className="w-full">
              <Link to="/get-quote">
                Start a similar project <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <RelatedContent heading="Related projects">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>
        </RelatedContent>
      )}

      <CTASection />
    </SiteLayout>
  );
}
