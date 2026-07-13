interface UpdatedDateProps {
  publishedAt: string;
  updatedAt?: string;
  className?: string;
}

/**
 * Small "Last updated" line intended for the bottom or top of long articles.
 * Emits a proper <time datetime="..."> element for machine parsing.
 */
export function UpdatedDate({ publishedAt, updatedAt, className }: UpdatedDateProps) {
  const showUpdated = updatedAt && updatedAt !== publishedAt;
  const iso = showUpdated ? updatedAt! : publishedAt;
  const label = showUpdated ? "Last updated" : "Published";
  return (
    <p className={`text-xs text-muted-foreground ${className ?? ""}`}>
      {label}{" "}
      <time dateTime={iso}>
        {new Date(iso).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
      </time>
    </p>
  );
}
