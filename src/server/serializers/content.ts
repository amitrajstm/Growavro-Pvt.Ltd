import type { BlogAuthorDocument } from "@/server/models/BlogAuthor";
import type { BlogCategoryDocument } from "@/server/models/BlogCategory";
import type { BlogPostDocument } from "@/server/models/BlogPost";
import type { BlogTagDocument } from "@/server/models/BlogTag";
import type { MediaAssetDocument } from "@/server/models/MediaAsset";
import type { TeamMemberDocument } from "@/server/models/TeamMember";
import type { TestimonialDocument } from "@/server/models/Testimonial";

function iso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

function idOf(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "object" && "_id" in value && value._id) return String(value._id);
  return String(value);
}

function mediaReference(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const ref = value as Record<string, unknown>;
  const mediaId = idOf(ref.mediaId);
  const url = typeof ref.url === "string" ? ref.url : undefined;
  if (!mediaId && !url) return undefined;
  return {
    mediaId,
    url,
    altText: typeof ref.altText === "string" ? ref.altText : "",
    caption: typeof ref.caption === "string" ? ref.caption : "",
  };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function blocks(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((block) => {
    const item = typeof block === "object" && block ? (block as Record<string, unknown>) : {};
    return {
      id: String(item.id ?? ""),
      type: String(item.type ?? "paragraph"),
      text: typeof item.text === "string" ? item.text : "",
      items: Array.isArray(item.items) ? item.items.map(String) : [],
      language: typeof item.language === "string" ? item.language : "",
      href: typeof item.href === "string" ? item.href : undefined,
      media: mediaReference(item.media),
      question: typeof item.question === "string" ? item.question : "",
      answer: typeof item.answer === "string" ? item.answer : "",
    };
  });
}

export function mediaAssetRecord(doc: MediaAssetDocument, usageCount = 0) {
  return {
    id: doc._id.toString(),
    fileName: doc.fileName,
    originalName: doc.originalName,
    storageKey: doc.storageKey,
    publicUrl: doc.publicUrl,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    width: doc.width,
    height: doc.height,
    altText: doc.altText ?? "",
    caption: doc.caption ?? "",
    folder: doc.folder ?? "",
    category: doc.category,
    usageCount,
    uploadedBy: idOf(doc.uploadedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function blogCategoryRecord(doc: BlogCategoryDocument, postsCount = 0) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? "",
    seoTitle: doc.seoTitle ?? "",
    seoDescription: doc.seoDescription ?? "",
    published: doc.published,
    displayOrder: doc.displayOrder,
    postsCount,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function blogTagRecord(doc: BlogTagDocument, usageCount = 0) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? "",
    usageCount,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function blogAuthorRecord(doc: BlogAuthorDocument, postsCount = 0) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    avatar: mediaReference(doc.avatar),
    jobTitle: doc.jobTitle ?? "",
    shortBio: doc.shortBio ?? "",
    fullBio: doc.fullBio ?? "",
    expertise: doc.expertise ?? [],
    socialLinks: doc.socialLinks ?? {},
    active: doc.active,
    featured: doc.featured,
    userId: idOf(doc.userId),
    initials: initials(doc.name),
    postsCount,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function blogPostRecord(
  doc: BlogPostDocument,
  lookup?: {
    category?: ReturnType<typeof blogCategoryRecord>;
    author?: ReturnType<typeof blogAuthorRecord>;
    tags?: ReturnType<typeof blogTagRecord>[];
  },
) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    slug: doc.slug,
    excerpt: doc.excerpt,
    content: blocks(doc.content),
    featuredImage: mediaReference(doc.featuredImage),
    authorId: idOf(doc.authorId)!,
    author: lookup?.author,
    categoryId: idOf(doc.categoryId)!,
    category: lookup?.category,
    tagIds: (doc.tagIds ?? []).map((tagId) => idOf(tagId)!).filter(Boolean),
    tags: lookup?.tags ?? [],
    status: doc.status,
    featured: doc.featured,
    indexable: doc.indexable,
    publishedAt: iso(doc.publishedAt),
    scheduledAt: iso(doc.scheduledAt),
    readingTime: doc.readingTime,
    keyTakeaways: doc.keyTakeaways ?? [],
    faqs: doc.faqs ?? [],
    relatedPostIds: (doc.relatedPostIds ?? []).map((postId) => idOf(postId)!).filter(Boolean),
    seo: doc.seo ?? {},
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function testimonialRecord(doc: TestimonialDocument) {
  return {
    id: doc._id.toString(),
    clientName: doc.clientName,
    clientRole: doc.clientRole ?? "",
    company: doc.company ?? "",
    country: doc.country ?? "",
    avatar: mediaReference(doc.avatar),
    review: doc.review,
    rating: doc.rating,
    serviceId: idOf(doc.serviceId),
    projectId: idOf(doc.projectId),
    featured: doc.featured,
    published: doc.published,
    displayOrder: doc.displayOrder,
    initials: initials(doc.clientName),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function teamMemberRecord(doc: TeamMemberDocument) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    role: doc.role,
    department: doc.department ?? "",
    photo: mediaReference(doc.photo),
    shortBio: doc.shortBio,
    fullBio: doc.fullBio ?? "",
    skills: doc.skills ?? [],
    socialLinks: doc.socialLinks ?? {},
    active: doc.active,
    featured: doc.featured,
    displayOrder: doc.displayOrder,
    initials: initials(doc.name),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}
