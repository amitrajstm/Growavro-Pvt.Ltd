import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CTASection } from "@/components/shared/CTASection";
import { BlogCard } from "@/components/shared/BlogCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { ArticleMeta } from "@/components/shared/ArticleMeta";
import { AuthorCard } from "@/components/shared/AuthorCard";
import { FAQSection } from "@/components/shared/FAQSection";
import { KeyTakeaways } from "@/components/shared/KeyTakeaways";
import { DirectAnswerBlock } from "@/components/shared/DirectAnswerBlock";
import { UpdatedDate } from "@/components/shared/UpdatedDate";
import { RelatedContent } from "@/components/shared/RelatedContent";
import { posts, getPost, type BlogPost } from "@/data/blog";
import { Facebook, Linkedin, Share2, Twitter } from "lucide-react";
import {
  buildSeo,
  jsonLd,
  notFoundHead,
  breadcrumbSchema,
  articleSchema,
  faqSchema,
} from "@/lib/seo";

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }): { post: BlogPost } => {
    const post = getPost(params.slug);
    if (!post) throw notFound();
    return { post };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return notFoundHead("Article");
    const { post } = loaderData;
    const path = `/blog/${params.slug}`;
    const seo = buildSeo({
      path,
      title: `${post.title} — Growavro Blog`,
      description: post.excerpt,
      type: "article",
    });
    return {
      ...seo,
      meta: [
        ...seo.meta,
        { property: "article:published_time", content: post.publishedAt },
        { property: "article:author", content: post.author.name },
        { property: "article:section", content: post.category },
      ],
      scripts: [
        jsonLd(
          articleSchema({
            title: post.title,
            description: post.excerpt,
            path,
            datePublished: post.publishedAt,
            authorName: post.author.name,
          }),
        ),
        jsonLd(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path },
          ]),
        ),
        ...(post.faqs && post.faqs.length ? [jsonLd(faqSchema(post.faqs))] : []),
      ],
    };
  },
  component: PostDetail,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-32 text-center">
        <h1 className="text-3xl font-bold">Article not found</h1>
        <p className="mt-3 text-muted-foreground">
          That article doesn't exist or has been moved. Browse the latest posts below.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/blog">Back to blog</Link>
        </Button>
      </div>
    </SiteLayout>
  ),
});

function PostDetail() {
  const { post } = Route.useLoaderData() as { post: BlogPost };
  const related = posts
    .filter((p) => p.slug !== post.slug && p.category === post.category)
    .slice(0, 3);
  const fallback = related.length ? related : posts.filter((p) => p.slug !== post.slug).slice(0, 3);

  const takeaways = post.content
    .map((s) => s.heading)
    .filter((h): h is string => Boolean(h))
    .slice(0, 4);
  const directAnswer = post.content[0]?.body;

  return (
    <SiteLayout>
      <article>
        <header className={`relative overflow-hidden bg-gradient-to-br ${post.cover}`}>
          <div aria-hidden className="absolute inset-0 grid-dots opacity-30" />
          <div className="container-page relative py-16 sm:py-24">
            <Breadcrumbs
              className="mb-6"
              items={[{ name: "Blog", path: "/blog" }, { name: post.category }]}
            />
            <Badge>{post.category}</Badge>
            <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
              {post.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{post.excerpt}</p>
            <ArticleMeta
              className="mt-6"
              authorName={post.author.name}
              authorRole={post.author.role}
              authorInitials={post.author.initials}
              publishedAt={post.publishedAt}
              readingTime={post.readingTime}
            />
          </div>
        </header>

        <div className="container-page grid gap-10 py-16 lg:grid-cols-12 sm:py-24">
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
              On this page
            </p>
            <ol className="mt-3 space-y-2 text-sm">
              {post.content
                .filter((s) => s.heading)
                .map((s) => (
                  <li key={s.heading}>
                    <a
                      href={`#${slug(s.heading!)}`}
                      className="rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                    >
                      {s.heading}
                    </a>
                  </li>
                ))}
              {post.faqs && (
                <li>
                  <a
                    href="#faqs"
                    className="rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  >
                    FAQs
                  </a>
                </li>
              )}
            </ol>
            <div className="mt-6 flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Share
              </p>
              <ShareBtn icon={<Twitter className="h-3.5 w-3.5" />} label="Share on X" />
              <ShareBtn icon={<Linkedin className="h-3.5 w-3.5" />} label="Share on LinkedIn" />
              <ShareBtn icon={<Facebook className="h-3.5 w-3.5" />} label="Share on Facebook" />
              <ShareBtn icon={<Share2 className="h-3.5 w-3.5" />} label="Copy link" />
            </div>
          </aside>

          <div className="lg:col-span-9">
            {takeaways.length > 0 && <KeyTakeaways items={takeaways} className="mb-10" />}
            {directAnswer && (
              <DirectAnswerBlock
                question={post.content[0]?.heading}
                answer={directAnswer.split(". ").slice(0, 2).join(". ") + "."}
                className="mb-10"
              />
            )}

            <div className="prose prose-slate max-w-none dark:prose-invert">
              {post.content.map((section, i) => (
                <section
                  key={i}
                  id={section.heading ? slug(section.heading) : undefined}
                  className="mt-10 first:mt-0"
                >
                  {section.heading && (
                    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                      {section.heading}
                    </h2>
                  )}
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                    {section.body}
                  </p>
                </section>
              ))}
            </div>

            {post.faqs && post.faqs.length > 0 && (
              <div id="faqs" className="mt-16">
                <FAQSection variant="inline" heading="FAQs" items={post.faqs} />
              </div>
            )}

            <UpdatedDate publishedAt={post.publishedAt} className="mt-10" />

            <AuthorCard
              className="mt-6"
              name={post.author.name}
              role={post.author.role}
              initials={post.author.initials}
            />
          </div>
        </div>
      </article>

      <RelatedContent heading="Related articles">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {fallback.map((p) => (
            <BlogCard key={p.slug} post={p} />
          ))}
        </div>
      </RelatedContent>

      <CTASection />
    </SiteLayout>
  );
}

function ShareBtn({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid h-7 w-7 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
    >
      {icon}
    </button>
  );
}

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
