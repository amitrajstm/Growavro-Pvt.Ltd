export interface AuthorCardProps {
  name: string;
  role?: string;
  initials?: string;
  bio?: string;
  className?: string;
}

/**
 * Larger author card rendered at the end of an article. Complements the
 * inline byline provided by ArticleMeta.
 */
export function AuthorCard({ name, role, initials, bio, className }: AuthorCardProps) {
  const displayInitials =
    initials ??
    name
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-6 ${className ?? ""}`}
      itemScope
      itemType="https://schema.org/Person"
    >
      <div className="flex items-start gap-4">
        <div
          aria-hidden
          className="grid h-12 w-12 place-items-center rounded-full gradient-brand text-sm font-bold text-brand-foreground"
        >
          {displayInitials}
        </div>
        <div>
          <p className="font-bold" itemProp="name">
            {name}
          </p>
          {role && (
            <p className="text-sm text-muted-foreground" itemProp="jobTitle">
              {role} · Growavro
            </p>
          )}
          {bio && <p className="mt-2 text-sm text-muted-foreground">{bio}</p>}
        </div>
      </div>
    </div>
  );
}
