import { Link } from "@tanstack/react-router";
import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface BlogCardPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: { name: string; role?: string; initials: string };
  publishedAt: string;
  readingTime: string;
  cover?: string;
  coverImage?: string;
  coverImageWidth?: number;
  coverImageHeight?: number;
}

export function BlogCard({ post, featured = false }: { post: BlogCardPost; featured?: boolean }) {
  return (
    <Link
      to="/blog/$slug"
      params={{ slug: post.slug }}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:border-brand/40 hover:shadow-elegant ${
        featured ? "md:grid md:grid-cols-2 md:gap-0" : ""
      }`}
    >
      <div
        className={`relative w-full overflow-hidden bg-gradient-to-br ${post.cover ?? "from-emerald-500/30 to-teal-500/20"} ${featured ? "aspect-video md:aspect-auto" : "aspect-[16/9]"}`}
      >
        {post.coverImage && (
          <img
            src={post.coverImage}
            alt=""
            width={post.coverImageWidth ?? 1200}
            height={post.coverImageHeight ?? 675}
            loading={featured ? "eager" : "lazy"}
            fetchPriority={featured ? "high" : "auto"}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 grid-dots opacity-30" />
        <Badge className="absolute left-4 top-4 bg-background text-foreground shadow-sm">
          {post.category}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className={`font-bold tracking-tight ${featured ? "text-2xl" : "text-lg"}`}>
          {post.title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">{post.excerpt}</p>
        <div className="mt-auto flex items-center gap-3 pt-6 text-xs text-muted-foreground">
          <div className="flex h-8 w-8 items-center justify-center rounded-full gradient-brand text-xs font-bold text-brand-foreground">
            {post.author.initials}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{post.author.name}</p>
            <p className="truncate">
              {new Date(post.publishedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <Clock className="h-3 w-3" /> {post.readingTime}
          </span>
        </div>
      </div>
    </Link>
  );
}
