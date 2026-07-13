import { Calendar, Clock, User } from "lucide-react";

export interface ArticleMetaProps {
  authorName: string;
  authorRole?: string;
  authorInitials?: string;
  publishedAt: string;
  updatedAt?: string;
  readingTime?: string;
  category?: string;
  className?: string;
}

/**
 * Reusable byline / article metadata row. Uses <time datetime="..."> so
 * dates are machine-readable, and puts the author in a proper element for
 * structured extraction.
 */
export function ArticleMeta({
  authorName,
  authorRole,
  authorInitials,
  publishedAt,
  updatedAt,
  readingTime,
  className,
}: ArticleMetaProps) {
  const initials =
    authorInitials ??
    authorName
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <div
      className={`flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground ${className ?? ""}`}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="grid h-8 w-8 place-items-center rounded-full gradient-brand text-xs font-bold text-brand-foreground"
        >
          {initials}
        </span>
        <div>
          <p className="font-semibold text-foreground" itemProp="author">
            <User className="mr-1 inline h-3.5 w-3.5" aria-hidden />
            {authorName}
          </p>
          {authorRole && <p className="text-xs">{authorRole}</p>}
        </div>
      </div>

      <span aria-hidden className="hidden h-4 w-px bg-border sm:inline-block" />

      <div className="flex items-center gap-1.5">
        <Calendar className="h-3.5 w-3.5" aria-hidden />
        <span>Published </span>
        <time dateTime={publishedAt} itemProp="datePublished">
          {formatDate(publishedAt)}
        </time>
      </div>

      {updatedAt && updatedAt !== publishedAt && (
        <div className="flex items-center gap-1.5">
          <span>Updated </span>
          <time dateTime={updatedAt} itemProp="dateModified">
            {formatDate(updatedAt)}
          </time>
        </div>
      )}

      {readingTime && (
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          <span>{readingTime}</span>
        </div>
      )}
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
