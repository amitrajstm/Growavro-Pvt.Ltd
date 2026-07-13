import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { CTASection } from "@/components/shared/CTASection";
import { BlogCard } from "@/components/shared/BlogCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { posts, blogCategories } from "@/data/blog";
import { Search } from "lucide-react";
import { buildSeo, jsonLd, breadcrumbSchema } from "@/lib/seo";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    ...buildSeo({
      path: "/blog",
      title: "Growavro Blog — Web, SEO, AI Search & Automation Insights",
      description:
        "Practical insights on website development, SEO, Local SEO, AEO, GEO, LLMO, AI search and business automation from the Growavro team.",
    }),
    scripts: [
      jsonLd(
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
        ]),
      ),
    ],
  }),
  component: BlogPage,
});

function BlogPage() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");

  const featured = posts.find((p) => p.featured);
  const rest = posts.filter((p) => p !== featured);

  const filtered = useMemo(() => {
    return rest.filter((p) => {
      if (cat !== "All" && p.category !== cat) return false;
      if (q && !`${p.title} ${p.excerpt}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [q, cat, rest]);

  return (
    <SiteLayout>
      <section className="border-b bg-surface py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Growavro blog"
            title="Playbooks, patterns and field notes"
            description="Deep-dives on shipping products, ranking in search, showing up in AI answers, and everything in between."
          />
        </div>
      </section>

      {featured && (
        <section className="py-12 sm:py-16">
          <div className="container-page">
            <BlogCard post={featured} featured />
          </div>
        </section>
      )}

      <section className="py-8">
        <div className="container-page">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search articles…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {["All", ...blogCategories].map((c) => (
                <Button
                  key={c}
                  size="sm"
                  variant={cat === c ? "brand" : "outline"}
                  onClick={() => setCat(c)}
                >
                  {c}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <BlogCard key={p.slug} post={p} />
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="mt-16 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-semibold">No articles match your filters.</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setQ("");
                  setCat("All");
                }}
              >
                Clear all
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="bg-surface py-16">
        <div className="container-page grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Get the Growavro newsletter</h2>
            <p className="mt-2 text-muted-foreground">
              One email a month with practical growth playbooks. No spam, ever.
            </p>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              (e.currentTarget.querySelector("input") as HTMLInputElement).value = "";
            }}
          >
            <Input type="email" required placeholder="you@company.com" />
            <Button variant="brand" type="submit">
              Subscribe
            </Button>
          </form>
        </div>
      </section>

      <CTASection />
    </SiteLayout>
  );
}

// Prevent unused import warning
export const _tags = Badge;
