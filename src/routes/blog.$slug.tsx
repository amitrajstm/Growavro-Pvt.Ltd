import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Facebook, Linkedin, Share2, Twitter } from "lucide-react";
import { SiteLayout } from "@/components/layout/SiteLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CTASection } from "@/components/shared/CTASection";
import { BlogCard, type BlogCardPost } from "@/components/shared/BlogCard";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { ArticleMeta } from "@/components/shared/ArticleMeta";
import { AuthorCard } from "@/components/shared/AuthorCard";
import { FAQSection } from "@/components/shared/FAQSection";
import { KeyTakeaways } from "@/components/shared/KeyTakeaways";
import { DirectAnswerBlock } from "@/components/shared/DirectAnswerBlock";
import { UpdatedDate } from "@/components/shared/UpdatedDate";
import { RelatedContent } from "@/components/shared/RelatedContent";
import { RichContent } from "@/components/shared/RichContent";
import { publicPageHeaders } from "@/lib/http-cache";
import {
  buildSeo,
  jsonLd,
  notFoundHead,
  breadcrumbSchema,
  articleSchema,
  faqSchema,
} from "@/lib/seo";
import { getBlogDetailData } from "@/features/public/public-content";

export const Route = createFileRoute("/blog/$slug")({
  headers: publicPageHeaders,
  loader: async ({ params }) => {
    const data = await getBlogDetailData({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return notFoundHead("Article");
    const { post } = loaderData;
    const path = `/blog/${params.slug}`;
    const seo = buildSeo({
      path,
      title: post.seo.title || `${post.title} - Growavro Blog`,
      description: post.seo.description || post.excerpt,
      type: "article",
      image: post.seo.ogImage?.url ?? post.featuredImage?.url,
      noindex: !post.indexable,
    });
    return {
      ...seo,
      meta: [
        ...seo.meta,
        { property: "article:published_time", content: post.publishedAt ?? post.updatedAt },
        { property: "article:author", content: post.author?.name ?? "Growavro" },
        { property: "article:section", content: post.category?.name ?? "Blog" },
      ],
      scripts: [
        jsonLd(
          articleSchema({
            title: post.title,
            description: post.excerpt,
            path,
            datePublished: post.publishedAt ?? post.updatedAt,
            dateModified: post.updatedAt,
            authorName: post.author?.name ?? "Growavro",
            image: post.featuredImage?.url,
          }),
        ),
        jsonLd(
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path },
          ]),
        ),
        ...(post.faqs.length ? [jsonLd(faqSchema(post.faqs))] : []),
      ],
    };
  },
  component: PostDetail,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-page py-32 text-center">
        <h1 className="text-3xl font-bold">Article not found</h1>
        <p className="mt-3 text-muted-foreground">
          That article does not exist, is unpublished, or has been moved.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/blog">Back to blog</Link>
        </Button>
      </div>
    </SiteLayout>
  ),
});

function PostDetail() {
  const { post, related } = Route.useLoaderData();
  const takeaways =
    post.keyTakeaways.length > 0
      ? post.keyTakeaways
      : post.content
          .filter((block) => block.type === "h2" || block.type === "h3")
          .map((block) => block.text ?? "")
          .filter(Boolean)
          .slice(0, 4);
  const directAnswer =
    post.content.find((block) => block.type === "direct-answer")?.text ??
    post.content.find((block) => block.type === "paragraph")?.text;

  return (
    <SiteLayout>
      <article>
        <header className="relative overflow-hidden bg-gradient-to-br from-emerald-500/30 to-teal-500/20">
          {post.featuredImage?.url && (
            <img
              src={post.featuredImage.url}
              alt=""
              width={post.featuredImage.width ?? 1600}
              height={post.featuredImage.height ?? 900}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
          )}
          <div aria-hidden className="absolute inset-0 grid-dots opacity-30" />
          <div className="container-page relative py-16 sm:py-24">
            <Breadcrumbs
              className="mb-6"
              items={[{ name: "Blog", path: "/blog" }, { name: post.category?.name ?? "Article" }]}
            />
            <Badge>{post.category?.name ?? "Blog"}</Badge>
            <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
              {post.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{post.excerpt}</p>
            <ArticleMeta
              className="mt-6"
              authorName={post.author?.name ?? "Growavro"}
              authorRole={post.author?.jobTitle}
              authorInitials={post.author?.initials}
              publishedAt={post.publishedAt ?? post.updatedAt}
              updatedAt={post.updatedAt}
              readingTime={`${post.readingTime} min read`}
            />
          </div>
        </header>

        <div className="container-page grid gap-10 py-16 sm:py-24 lg:grid-cols-12">
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
              On this page
            </p>
            <ol className="mt-3 space-y-2 text-sm">
              {post.content
                .filter((block) => block.type === "h2" || block.type === "h3")
                .map((block) => (
                  <li key={block.id}>
                    <a
                      href={`#${slug(block.text ?? "")}`}
                      className="rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                    >
                      {block.text}
                    </a>
                  </li>
                ))}
              {post.faqs.length > 0 && (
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
              <DirectAnswerBlock question={post.title} answer={directAnswer} className="mb-10" />
            )}
            <div className="prose prose-slate max-w-none dark:prose-invert">
              <RichContent blocks={post.content} />
            </div>
            {post.faqs.length > 0 && (
              <div id="faqs" className="mt-16">
                <FAQSection variant="inline" heading="FAQs" items={post.faqs} />
              </div>
            )}
            <UpdatedDate publishedAt={post.publishedAt ?? post.updatedAt} className="mt-10" />
            <AuthorCard
              className="mt-6"
              name={post.author?.name ?? "Growavro"}
              role={post.author?.jobTitle}
              initials={post.author?.initials}
            />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <RelatedContent heading="Related articles">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <BlogCard key={p.slug} post={p} />
            ))}
          </div>
        </RelatedContent>
      )}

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
