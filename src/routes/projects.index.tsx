import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { ProjectCard } from "@/components/shared/ProjectCard";
import { CTASection } from "@/components/shared/CTASection";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { projects, projectIndustries, projectTechnologies } from "@/data/projects";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/projects/")({
  head: () => ({
    ...buildSeo({
      path: "/projects",
      title: "Projects & Case Studies — Growavro",
      description:
        "Selected Growavro case studies across marketplaces, healthcare, ecommerce, education, SaaS and SEO growth engagements worldwide.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Projects", path: "/projects" },
        ]),
      ),
    ],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState<string>("All");
  const [tech, setTech] = useState<string>("All");

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (industry !== "All" && p.industry !== industry) return false;
      if (tech !== "All" && !p.technologies.includes(tech)) return false;
      if (q && !`${p.title} ${p.client} ${p.industry}`.toLowerCase().includes(q.toLowerCase()))
        return false;
      return true;
    });
  }, [q, industry, tech]);

  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Selected work"
            title="Projects that paid back"
            description="A slice of the work we've shipped across marketplaces, healthcare, ecommerce, SaaS and SEO growth."
          />
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container-page">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search projects…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <FilterPills
              label="Industry"
              active={industry}
              onChange={setIndustry}
              options={projectIndustries}
            />
          </div>
          <div className="mt-3">
            <FilterPills
              label="Technology"
              active={tech}
              onChange={setTech}
              options={projectTechnologies}
            />
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="mt-16 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-semibold">No projects match your filters.</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try clearing filters or the search field.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setQ("");
                  setIndustry("All");
                  setTech("All");
                }}
              >
                Clear all
              </Button>
            </div>
          )}

          <div className="mt-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Button variant="outline" size="sm" disabled>
              Previous
            </Button>
            <span className="rounded-md border border-border px-3 py-1">1</span>
            <Button variant="outline" size="sm" disabled>
              Next
            </Button>
          </div>
        </div>
      </section>

      <CTASection />
    </SiteLayout>
  );
}

function FilterPills({
  label,
  active,
  onChange,
  options,
}: {
  label: string;
  active: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}:
      </span>
      {["All", ...options].map((o) => (
        <Button
          key={o}
          size="sm"
          variant={active === o ? "brand" : "outline"}
          onClick={() => onChange(o)}
        >
          {o}
        </Button>
      ))}
    </div>
  );
}
