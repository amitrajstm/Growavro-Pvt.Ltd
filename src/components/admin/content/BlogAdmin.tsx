import { Link, useNavigate } from "@tanstack/react-router";
import { Copy, Edit, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { RecordStatusBadge } from "@/components/admin/Phase2BAdmin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { UnsavedChangesPrompt } from "@/hooks/use-unsaved-warning";
import {
  blogAuthorsRepo,
  blogCategoriesRepo,
  blogPostsRepo,
  blogTagsRepo,
  useBlogAuthors,
  useBlogCategories,
  useBlogPostRecord,
  useBlogPosts,
  useBlogTags,
} from "@/features/admin/content-repositories";
import type {
  BlogAuthorRecord,
  BlogCategoryRecord,
  BlogPostRecord,
  BlogPostStatus,
  BlogTagRecord,
  MediaReferenceRecord,
  RichContentBlockRecord,
} from "@/features/admin/content-types";
import { toast } from "sonner";
import { AdminApiError } from "@/features/admin/repositories";
import { MediaPicker } from "./MediaPicker";
import { RichContentEditor } from "./RichContentEditor";
import { blankContentBlock } from "./rich-content-utils";

const STATUS_LABEL: Record<BlogPostStatus, string> = {
  draft: "Draft",
  review: "In review",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

const STATUS_TONE: Record<BlogPostStatus, string> = {
  draft: "neutral",
  review: "warn",
  scheduled: "info",
  published: "good",
  archived: "bad",
};

export function BlogListAdmin() {
  const posts = useBlogPosts();
  const categories = useBlogCategories();
  const authors = useBlogAuthors();
  useBlogTags();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<BlogPostStatus | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return posts
      .filter((post) => (status === "all" ? true : post.status === status))
      .filter((post) =>
        needle ? `${post.title} ${post.excerpt}`.toLowerCase().includes(needle) : true,
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [posts, q, status]);

  const ids = filtered.map((post) => post.id);
  const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Action failed.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog CMS"
        description="Create, review, schedule and publish Growavro articles."
        actions={
          <Button asChild size="sm">
            <Link to={"/admin/blog/new" as never}>
              <Plus className="mr-1.5 h-4 w-4" />
              New post
            </Link>
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              className="pl-8"
              placeholder="Search posts..."
            />
          </div>
          <Select
            value={status}
            onValueChange={(value: BlogPostStatus | "all") => setStatus(value)}
          >
            <SelectTrigger className="md:w-44" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () =>
                    blogPostsRepo.bulkUpdate([...selected], {
                      status: "published",
                      publishedAt: new Date().toISOString(),
                    }),
                  "Posts published",
                ).then(() => setSelected(new Set()))
              }
            >
              Bulk publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () => blogPostsRepo.bulkUpdate([...selected], { status: "archived" }),
                  "Posts archived",
                ).then(() => setSelected(new Set()))
              }
            >
              Bulk archive
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setConfirmDelete([...selected])}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState icon={Search} title="No posts found" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(checked) => {
                        setSelected(checked ? new Set(ids) : new Set());
                      }}
                      aria-label="Select all posts"
                    />
                  </th>
                  <th className="px-4 py-3 text-left">Post</th>
                  <th className="px-4 py-3 text-left">Taxonomy</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Updated</th>
                  <th className="w-48 px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((post) => (
                  <tr key={post.id}>
                    <td className="px-4 py-3">
                      <Checkbox
                        checked={selected.has(post.id)}
                        onCheckedChange={(checked) =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (checked) next.add(post.id);
                            else next.delete(post.id);
                            return next;
                          })
                        }
                        aria-label={`Select ${post.title}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={"/admin/blog/$postId" as never}
                        params={{ postId: post.id } as never}
                        className="font-medium hover:underline"
                      >
                        {post.title}
                      </Link>
                      <p className="line-clamp-1 text-xs text-muted-foreground">{post.excerpt}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <p>
                        {post.category?.name ??
                          categories.find((cat) => cat.id === post.categoryId)?.name ??
                          "No category"}
                      </p>
                      <p>
                        {post.author?.name ??
                          authors.find((author) => author.id === post.authorId)?.name ??
                          "No author"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <RecordStatusBadge
                        label={STATUS_LABEL[post.status]}
                        tone={STATUS_TONE[post.status]}
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(post.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button asChild size="icon" variant="ghost" aria-label="Edit">
                          <Link
                            to={"/admin/blog/$postId/edit" as never}
                            params={{ postId: post.id } as never}
                          >
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            run(() => blogPostsRepo.duplicate(post.id), "Post duplicated")
                          }
                          aria-label="Duplicate"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => setConfirmDelete([post.id])}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.length ?? 0} post(s)?`}
        description="Deleted posts cannot be recovered."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          const ids = confirmDelete ?? [];
          await run(() => blogPostsRepo.bulkDelete(ids), "Posts deleted");
          setSelected(new Set());
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}

export function BlogPostEditorAdmin({ postId }: { postId?: string }) {
  const { record, loading } = useBlogPostRecord(postId ?? "");
  if (postId && loading)
    return <Card className="p-8 text-center text-sm text-muted-foreground">Loading post...</Card>;
  if (postId && !record)
    return <Card className="p-8 text-center text-sm text-muted-foreground">Post not found.</Card>;
  return <BlogPostForm record={record ?? undefined} />;
}

function BlogPostForm({ record }: { record?: BlogPostRecord }) {
  const navigate = useNavigate();
  const categories = useBlogCategories();
  const tags = useBlogTags();
  const authors = useBlogAuthors();
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState(record ? "Loaded" : "Draft not saved yet");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState(() => ({
    title: record?.title ?? "",
    slug: record?.slug ?? "",
    excerpt: record?.excerpt ?? "",
    content: record?.content.length ? record.content : [blankContentBlock()],
    featuredImage: record?.featuredImage,
    authorId: record?.authorId ?? "",
    categoryId: record?.categoryId ?? "",
    tagIds: record?.tagIds ?? [],
    status: record?.status ?? ("draft" as BlogPostStatus),
    featured: record?.featured ?? false,
    indexable: record?.indexable ?? true,
    publishedAt: record?.publishedAt ?? "",
    scheduledAt: record?.scheduledAt ?? "",
    keyTakeaways: (record?.keyTakeaways ?? []).join("\n"),
    faqs: record?.faqs ?? [],
    relatedPostIds: record?.relatedPostIds ?? [],
    seoTitle: record?.seo.title ?? "",
    seoDescription: record?.seo.description ?? "",
    canonicalOverride: record?.seo.canonicalOverride ?? "",
    ogTitle: record?.seo.ogTitle ?? "",
    ogDescription: record?.seo.ogDescription ?? "",
    ogImage: record?.seo.ogImage,
  }));

  const patch = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSaveStatus("Unsaved changes");
  };

  const save = async (nextStatus?: BlogPostStatus) => {
    setError(null);
    setSaveStatus("Saving...");
    const status = nextStatus ?? data.status;
    const now = new Date().toISOString();
    const payload = {
      title: data.title,
      slug: data.slug || slugify(data.title),
      excerpt: data.excerpt,
      content: data.content,
      featuredImage: data.featuredImage,
      authorId: data.authorId,
      categoryId: data.categoryId,
      tagIds: data.tagIds,
      status,
      featured: data.featured,
      indexable: data.indexable,
      publishedAt: status === "published" ? data.publishedAt || now : data.publishedAt,
      scheduledAt: status === "scheduled" ? data.scheduledAt : "",
      keyTakeaways: data.keyTakeaways
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
      faqs: data.faqs.filter((faq) => faq.q.trim() && faq.a.trim()),
      relatedPostIds: data.relatedPostIds,
      seo: {
        title: data.seoTitle,
        description: data.seoDescription,
        canonicalOverride: data.canonicalOverride,
        ogTitle: data.ogTitle,
        ogDescription: data.ogDescription,
        ogImage: data.ogImage,
      },
    };
    try {
      const saved = record
        ? await blogPostsRepo.update(record.id, payload)
        : await blogPostsRepo.create(payload);
      setDirty(false);
      setSaveStatus(`Saved ${new Date().toLocaleTimeString()}`);
      toast.success("Post saved");
      if (!record) {
        navigate({
          to: "/admin/blog/$postId/edit" as never,
          params: { postId: saved.id } as never,
          replace: true,
          ignoreBlocker: true,
        });
      }
    } catch (caught) {
      const message = caught instanceof AdminApiError ? caught.message : "Unable to save post.";
      setError(message);
      setSaveStatus("Save failed");
      toast.error(message);
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <UnsavedChangesPrompt dirty={dirty} />
      <PageHeader
        title={record ? `Edit: ${record.title}` : "New blog post"}
        description="Structured content, SEO and publishing controls."
        actions={
          <div className="flex flex-wrap gap-2">
            {record && (
              <Button asChild type="button" variant="outline" size="sm">
                <Link to={"/admin/blog/$postId" as never} params={{ postId: record.id } as never}>
                  Preview
                </Link>
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => void save("review")}>
              Send to review
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void save("published")}
            >
              Publish
            </Button>
            <Button type="submit" size="sm">
              Save draft
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title" value={data.title} onChange={(value) => patch("title", value)} />
              <Field
                label="Slug"
                value={data.slug}
                onChange={(value) => patch("slug", slugify(value))}
                placeholder="article-slug"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="excerpt">Excerpt</Label>
              <Textarea
                id="excerpt"
                rows={3}
                value={data.excerpt}
                onChange={(event) => patch("excerpt", event.target.value)}
              />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Content editor</h2>
            <RichContentEditor
              value={data.content}
              onChange={(content: RichContentBlockRecord[]) => patch("content", content)}
              saveStatus={saveStatus}
              onPreview={
                record
                  ? () =>
                      navigate({
                        to: "/admin/blog/$postId" as never,
                        params: { postId: record.id } as never,
                      })
                  : undefined
              }
            />
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold">SEO</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label={`SEO title (${data.seoTitle.length}/70)`}
                value={data.seoTitle}
                onChange={(value) => patch("seoTitle", value)}
              />
              <Field
                label={`SEO description (${data.seoDescription.length}/170)`}
                value={data.seoDescription}
                onChange={(value) => patch("seoDescription", value)}
              />
              <Field
                label="Canonical override"
                value={data.canonicalOverride}
                onChange={(value) => patch("canonicalOverride", value)}
              />
              <Field
                label="OG title"
                value={data.ogTitle}
                onChange={(value) => patch("ogTitle", value)}
              />
            </div>
            <Field
              label="OG description"
              value={data.ogDescription}
              onChange={(value) => patch("ogDescription", value)}
            />
            <MediaPicker
              label="OG image"
              category="seo"
              value={data.ogImage}
              onChange={(value) => patch("ogImage", value)}
            />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold">Publish settings</h2>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={data.status}
                onValueChange={(value: BlogPostStatus) => patch("status", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Field
              label="Published at"
              type="datetime-local"
              value={toLocalDate(data.publishedAt)}
              onChange={(value) => patch("publishedAt", fromLocalDate(value))}
            />
            <Field
              label="Scheduled at"
              type="datetime-local"
              value={toLocalDate(data.scheduledAt)}
              onChange={(value) => patch("scheduledAt", fromLocalDate(value))}
            />
            <Toggle
              label="Featured"
              checked={data.featured}
              onChange={(value) => patch("featured", value)}
            />
            <Toggle
              label="Indexable"
              checked={data.indexable}
              onChange={(value) => patch("indexable", value)}
            />
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold">Taxonomy</h2>
            <Select value={data.authorId} onValueChange={(value) => patch("authorId", value)}>
              <SelectTrigger aria-label="Author">
                <SelectValue placeholder="Author" />
              </SelectTrigger>
              <SelectContent>
                {authors.map((author) => (
                  <SelectItem key={author.id} value={author.id}>
                    {author.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={data.categoryId} onValueChange={(value) => patch("categoryId", value)}>
              <SelectTrigger aria-label="Category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <label
                    key={tag.id}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                  >
                    <Checkbox
                      checked={data.tagIds.includes(tag.id)}
                      onCheckedChange={(checked) =>
                        patch(
                          "tagIds",
                          checked
                            ? [...data.tagIds, tag.id]
                            : data.tagIds.filter((id) => id !== tag.id),
                        )
                      }
                    />
                    {tag.name}
                  </label>
                ))}
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            <MediaPicker
              label="Featured image"
              category="blog"
              value={data.featuredImage}
              onChange={(value) => patch("featuredImage", value)}
            />
            <div className="space-y-1.5">
              <Label htmlFor="takeaways">Key takeaways, one per line</Label>
              <Textarea
                id="takeaways"
                rows={5}
                value={data.keyTakeaways}
                onChange={(event) => patch("keyTakeaways", event.target.value)}
              />
            </div>
          </Card>
        </aside>
      </div>
    </form>
  );
}

export function BlogPostPreviewAdmin({ postId }: { postId: string }) {
  const { record, loading } = useBlogPostRecord(postId);
  if (loading)
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">Loading preview...</Card>
    );
  if (!record)
    return <Card className="p-8 text-center text-sm text-muted-foreground">Post not found.</Card>;
  return (
    <div className="space-y-6">
      <PageHeader
        title={record.title}
        description="Admin preview of the structured public article."
        actions={
          <Button asChild size="sm">
            <Link to={"/admin/blog/$postId/edit" as never} params={{ postId: record.id } as never}>
              Edit
            </Link>
          </Button>
        }
      />
      <Card className="p-6">
        <p className="text-sm text-muted-foreground">
          {record.category?.name} · {record.author?.name} · {record.readingTime} min read
        </p>
        <p className="mt-4 text-lg text-muted-foreground">{record.excerpt}</p>
        <div className="prose prose-slate mt-8 max-w-none dark:prose-invert">
          <RichContent blocks={record.content} />
        </div>
      </Card>
    </div>
  );
}

export function RichContent({ blocks }: { blocks: RichContentBlockRecord[] }) {
  return (
    <>
      {blocks.map((block) => {
        if (block.type === "h2") return <h2 key={block.id}>{block.text}</h2>;
        if (block.type === "h3") return <h3 key={block.id}>{block.text}</h3>;
        if (block.type === "blockquote")
          return <blockquote key={block.id}>{block.text}</blockquote>;
        if (block.type === "code")
          return (
            <pre key={block.id}>
              <code>{block.text}</code>
            </pre>
          );
        if (block.type === "separator") return <hr key={block.id} />;
        if (block.type === "bulleted-list")
          return (
            <ul key={block.id}>
              {(block.items ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        if (block.type === "numbered-list")
          return (
            <ol key={block.id}>
              {(block.items ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          );
        if (block.type === "image" && block.media?.url)
          return (
            <img
              key={block.id}
              src={block.media.url}
              alt={block.media.altText ?? ""}
              width={block.media.width ?? 1200}
              height={block.media.height ?? 675}
              loading="lazy"
              decoding="async"
              className="rounded-md"
            />
          );
        if (block.type === "faq")
          return (
            <div key={block.id}>
              <h3>{block.question}</h3>
              <p>{block.answer}</p>
            </div>
          );
        if (
          block.type === "callout" ||
          block.type === "direct-answer" ||
          block.type === "key-takeaway"
        ) {
          return (
            <div
              key={block.id}
              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4"
            >
              {block.text}
            </div>
          );
        }
        return <p key={block.id}>{block.text}</p>;
      })}
    </>
  );
}

export function BlogCategoriesAdmin() {
  const rows = useBlogCategories();
  return (
    <TaxonomyAdmin<BlogCategoryRecord>
      title="Blog categories"
      description="Organize public articles by primary topic."
      rows={rows}
      create={blogCategoriesRepo.create}
      update={blogCategoriesRepo.update}
      remove={(id, replacement) =>
        blogCategoriesRepo.delete(id, replacement ? { reassignToCategoryId: replacement } : {})
      }
      hasPublished
    />
  );
}

export function BlogTagsAdmin() {
  const rows = useBlogTags();
  return (
    <TaxonomyAdmin<BlogTagRecord>
      title="Blog tags"
      description="Manage secondary topic tags and merge duplicates."
      rows={rows}
      create={blogTagsRepo.create}
      update={blogTagsRepo.update}
      remove={(id) => blogTagsRepo.delete(id)}
    />
  );
}

export function BlogAuthorsAdmin() {
  const authors = useBlogAuthors();
  const [editing, setEditing] = useState<Partial<BlogAuthorRecord> | null>(null);
  const [q, setQ] = useState("");
  const filtered = authors.filter((author) =>
    `${author.name} ${author.jobTitle}`.toLowerCase().includes(q.toLowerCase()),
  );
  const save = async () => {
    if (!editing?.name || !editing.slug) return;
    const payload = {
      name: editing.name,
      slug: editing.slug,
      jobTitle: editing.jobTitle ?? "",
      shortBio: editing.shortBio ?? "",
      fullBio: editing.fullBio ?? "",
      expertise: editing.expertise ?? [],
      socialLinks: editing.socialLinks ?? {},
      active: !!editing.active,
      featured: !!editing.featured,
      avatar: editing.avatar,
    };
    try {
      if (editing.id) await blogAuthorsRepo.update(editing.id, payload);
      else await blogAuthorsRepo.create(payload);
      setEditing(null);
      toast.success("Author saved");
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Unable to save author.");
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog authors"
        description="Public author profiles and E-E-A-T information."
        actions={
          <Button
            size="sm"
            onClick={() => setEditing({ active: true, featured: false, expertise: [] })}
          >
            <Plus className="mr-1.5 h-4 w-4" /> New author
          </Button>
        }
      />
      <Input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Search authors..."
      />
      {editing && (
        <Card className="space-y-4 p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Name"
              value={editing.name ?? ""}
              onChange={(value) =>
                setEditing({ ...editing, name: value, slug: editing.slug || slugify(value) })
              }
            />
            <Field
              label="Slug"
              value={editing.slug ?? ""}
              onChange={(value) => setEditing({ ...editing, slug: slugify(value) })}
            />
            <Field
              label="Job title"
              value={editing.jobTitle ?? ""}
              onChange={(value) => setEditing({ ...editing, jobTitle: value })}
            />
            <Field
              label="Expertise, comma separated"
              value={(editing.expertise ?? []).join(", ")}
              onChange={(value) => setEditing({ ...editing, expertise: split(value) })}
            />
          </div>
          <MediaPicker
            label="Avatar"
            category="blog"
            value={editing.avatar}
            onChange={(value) => setEditing({ ...editing, avatar: value })}
          />
          <TextArea
            label="Short bio"
            value={editing.shortBio ?? ""}
            onChange={(value) => setEditing({ ...editing, shortBio: value })}
          />
          <TextArea
            label="Full bio"
            value={editing.fullBio ?? ""}
            onChange={(value) => setEditing({ ...editing, fullBio: value })}
          />
          <div className="flex flex-wrap gap-4">
            <Toggle
              label="Active"
              checked={!!editing.active}
              onChange={(value) => setEditing({ ...editing, active: value })}
            />
            <Toggle
              label="Featured"
              checked={!!editing.featured}
              onChange={(value) => setEditing({ ...editing, featured: value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save()}>Save author</Button>
          </div>
        </Card>
      )}
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Author</th>
              <th className="px-4 py-3">Posts</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((author) => (
              <tr key={author.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{author.name}</p>
                  <p className="text-xs text-muted-foreground">{author.jobTitle}</p>
                </td>
                <td className="px-4 py-3 text-center">{author.postsCount}</td>
                <td className="px-4 py-3 text-center">{author.active ? "Active" : "Inactive"}</td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => setEditing(author)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function TaxonomyAdmin<T extends BlogCategoryRecord | BlogTagRecord>({
  title,
  description,
  rows,
  create,
  update,
  remove,
  hasPublished,
}: {
  title: string;
  description: string;
  rows: T[];
  create: (input: Partial<T>) => Promise<T>;
  update: (id: string, input: Partial<T>) => Promise<T>;
  remove: (id: string, replacementId?: string) => Promise<void>;
  hasPublished?: boolean;
}) {
  const [editing, setEditing] = useState<Partial<T> | null>(null);
  const [q, setQ] = useState("");
  const filtered = rows.filter((row) =>
    `${row.name} ${row.description}`.toLowerCase().includes(q.toLowerCase()),
  );
  async function save() {
    if (!editing?.name) return;
    const payload = {
      ...editing,
      slug: editing.slug || slugify(editing.name),
    };
    try {
      if (editing.id) await update(editing.id, payload);
      else await create(payload);
      setEditing(null);
      toast.success("Saved");
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Unable to save.");
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button
            size="sm"
            onClick={() => setEditing({ published: false } as unknown as Partial<T>)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> New
          </Button>
        }
      />
      <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search..." />
      {editing && (
        <Card className="space-y-4 p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Name"
              value={editing.name ?? ""}
              onChange={(value) =>
                setEditing({ ...editing, name: value, slug: editing.slug || slugify(value) })
              }
            />
            <Field
              label="Slug"
              value={editing.slug ?? ""}
              onChange={(value) => setEditing({ ...editing, slug: slugify(value) })}
            />
          </div>
          <TextArea
            label="Description"
            value={editing.description ?? ""}
            onChange={(value) => setEditing({ ...editing, description: value })}
          />
          {hasPublished && (
            <Toggle
              label="Published"
              checked={!!(editing as Partial<BlogCategoryRecord>).published}
              onChange={(value) => setEditing({ ...editing, published: value } as Partial<T>)}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save()}>Save</Button>
          </div>
        </Card>
      )}
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Slug</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-3 font-medium">{row.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.slug}</td>
                <td className="px-4 py-3 text-center">
                  {"postsCount" in row ? row.postsCount : row.usageCount}
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      void remove(row.id).catch((error) =>
                        toast.error(error instanceof Error ? error.message : "Delete failed"),
                      )
                    }
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={4} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Switch checked={checked} onCheckedChange={onChange} /> {label}
    </label>
  );
}

function split(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function toLocalDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fromLocalDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
