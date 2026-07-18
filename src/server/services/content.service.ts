import mongoose from "mongoose";

import { ApiError } from "@/server/http/errors";
import { BlogAuthorModel } from "@/server/models/BlogAuthor";
import { BlogCategoryModel } from "@/server/models/BlogCategory";
import { BlogPostModel, type BlogPostStatus } from "@/server/models/BlogPost";
import { BlogTagModel } from "@/server/models/BlogTag";
import { AdminNotificationModel } from "@/server/models/AdminNotification";
import { MediaAssetModel, type MediaAssetCategory } from "@/server/models/MediaAsset";
import { ProjectModel } from "@/server/models/Project";
import { TeamMemberModel } from "@/server/models/TeamMember";
import { TestimonialModel } from "@/server/models/Testimonial";
import { TrustedBrandModel } from "@/server/models/TrustedBrand";
import {
  blogAuthorRecord,
  blogCategoryRecord,
  blogPostRecord,
  blogTagRecord,
  mediaAssetRecord,
  teamMemberRecord,
  testimonialRecord,
} from "@/server/serializers/content";
import {
  countContentWords,
  normalizeName,
  readingTimeFromWords,
  sanitizeContentBlocks,
  sanitizeMediaReference,
  toSlug,
} from "@/server/services/content-sanitizer";
import { getMediaStorageAdapter, type StoredMedia } from "@/server/services/media-storage.service";
import type {
  BlogAuthorInput,
  BlogCategoryInput,
  BlogPostInput,
  BlogTagInput,
  TeamMemberInput,
  TestimonialInput,
} from "@/server/validation/content";

const { Types } = mongoose;

export interface ContentListOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  published?: boolean;
  active?: boolean;
  featured?: boolean;
  category?: string;
  tag?: string;
  author?: string;
  sort?: string;
}

function paging(options: ContentListOptions) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function objectId(value: string) {
  return new Types.ObjectId(value);
}

function optionalObjectId(value: unknown) {
  return typeof value === "string" && value ? objectId(value) : undefined;
}

function optionalDate(value: unknown) {
  if (!value || typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function searchOr(search: string | undefined, fields: string[]) {
  const normalized = cleanString(search);
  if (!normalized) return {};
  const regex = new RegExp(normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

function duplicateError(error: unknown, label: string): never {
  if (error && typeof error === "object" && "code" in error && error.code === 11000) {
    throw new ApiError(409, "CONFLICT", `${label} already exists.`);
  }
  throw error;
}

function mediaPatch(value: unknown) {
  return sanitizeMediaReference(value as never);
}

function seoPatch(value: BlogPostInput["seo"]) {
  return {
    title: cleanString(value.title),
    description: cleanString(value.description),
    canonicalOverride: cleanString(value.canonicalOverride),
    ogTitle: cleanString(value.ogTitle),
    ogDescription: cleanString(value.ogDescription),
    ogImage: mediaPatch(value.ogImage),
  };
}

function normalizeBlogPost(input: BlogPostInput, userId: string, currentId?: string) {
  if (currentId && input.relatedPostIds.includes(currentId)) {
    throw new ApiError(400, "BAD_REQUEST", "A post cannot relate to itself.");
  }
  const content = sanitizeContentBlocks(input.content);
  const words = countContentWords(content as Array<Record<string, unknown>>);
  const status: BlogPostStatus = input.status;
  const now = new Date();
  const publishedAt =
    status === "published"
      ? (optionalDate(input.publishedAt) ?? now)
      : optionalDate(input.publishedAt);
  const scheduledAt = status === "scheduled" ? optionalDate(input.scheduledAt) : undefined;
  return {
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    content,
    featuredImage: mediaPatch(input.featuredImage),
    authorId: objectId(input.authorId),
    categoryId: objectId(input.categoryId),
    tagIds: input.tagIds.map(objectId),
    status,
    featured: input.featured,
    indexable: input.indexable,
    publishedAt,
    scheduledAt,
    readingTime: readingTimeFromWords(words),
    keyTakeaways: input.keyTakeaways,
    faqs: input.faqs,
    relatedPostIds: input.relatedPostIds.map(objectId),
    seo: seoPatch(input.seo),
    updatedBy: userId,
  };
}

async function enrichBlogPosts(rows: Awaited<ReturnType<typeof BlogPostModel.find>>) {
  const categoryIds = [...new Set(rows.map((row) => row.categoryId.toString()))];
  const authorIds = [...new Set(rows.map((row) => row.authorId.toString()))];
  const tagIds = [...new Set(rows.flatMap((row) => (row.tagIds ?? []).map((id) => id.toString())))];
  const [categories, authors, tags] = await Promise.all([
    BlogCategoryModel.find({ _id: { $in: categoryIds } }),
    BlogAuthorModel.find({ _id: { $in: authorIds } }),
    BlogTagModel.find({ _id: { $in: tagIds } }),
  ]);
  const categoryMap = new Map(
    categories.map((item) => [item._id.toString(), blogCategoryRecord(item)]),
  );
  const authorMap = new Map(authors.map((item) => [item._id.toString(), blogAuthorRecord(item)]));
  const tagMap = new Map(tags.map((item) => [item._id.toString(), blogTagRecord(item)]));
  return rows.map((row) =>
    blogPostRecord(row, {
      category: categoryMap.get(row.categoryId.toString()),
      author: authorMap.get(row.authorId.toString()),
      tags: (row.tagIds ?? []).map((id) => tagMap.get(id.toString())).filter(Boolean) as ReturnType<
        typeof blogTagRecord
      >[],
    }),
  );
}

async function createNotification(input: {
  type: string;
  title: string;
  body?: string;
  href: string;
  userId?: string;
}) {
  await AdminNotificationModel.create({
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href,
    createdBy: input.userId,
  }).catch(() => undefined);
}

// Media --------------------------------------------------------------------

export async function listMediaAssets(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["fileName", "originalName", "altText", "caption"]),
    ...(options.category ? { category: options.category } : {}),
    ...(options.status ? { mimeType: new RegExp(options.status, "i") } : {}),
  };
  const [rows, total] = await Promise.all([
    MediaAssetModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    MediaAssetModel.countDocuments(filter),
  ]);
  const usages = await Promise.all(rows.map((row) => mediaUsageCount(row._id.toString())));
  return {
    rows: rows.map((row, index) => mediaAssetRecord(row, usages[index])),
    page,
    pageSize,
    total,
  };
}

export async function createMediaAsset(input: {
  stored: StoredMedia;
  category: MediaAssetCategory;
  folder?: string;
  altText?: string;
  caption?: string;
  userId: string;
}) {
  const doc = await MediaAssetModel.create({
    ...input.stored,
    category: input.category,
    folder: input.folder,
    altText: input.altText,
    caption: input.caption,
    uploadedBy: input.userId,
  });
  await createNotification({
    type: "media.uploaded",
    title: "New media uploaded",
    href: "/admin/media",
    userId: input.userId,
  });
  return mediaAssetRecord(doc, 0);
}

export async function uploadMediaAsset(input: {
  file: File;
  category: MediaAssetCategory;
  folder?: string;
  altText?: string;
  caption?: string;
  userId: string;
}) {
  const stored = await getMediaStorageAdapter().upload({
    file: input.file,
    category: input.category,
    folder: input.folder,
  });
  return createMediaAsset({ ...input, stored });
}

export async function updateMediaAsset(id: string, input: Record<string, unknown>, userId: string) {
  const doc = await MediaAssetModel.findByIdAndUpdate(
    id,
    {
      altText: cleanString(input.altText) ?? "",
      caption: cleanString(input.caption) ?? "",
      folder: cleanString(input.folder) ?? "",
      category: input.category,
      updatedBy: userId,
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Media asset not found.");
  return mediaAssetRecord(doc, await mediaUsageCount(id));
}

export async function mediaUsageCount(id: string) {
  const details = await mediaUsageDetails(id);
  return Object.values(details).reduce((total, count) => total + count, 0);
}

async function mediaUsageDetails(id: string) {
  const mediaId = objectId(id);
  const [blogCount, authorCount, testimonialCount, teamCount, projectCount, trustedBrandCount] =
    await Promise.all([
      BlogPostModel.countDocuments({
        $or: [
          { "featuredImage.mediaId": mediaId },
          { "seo.ogImage.mediaId": mediaId },
          { "content.media.mediaId": mediaId },
        ],
      }),
      BlogAuthorModel.countDocuments({ "avatar.mediaId": mediaId }),
      TestimonialModel.countDocuments({ "avatar.mediaId": mediaId }),
      TeamMemberModel.countDocuments({ "photo.mediaId": mediaId }),
      ProjectModel.countDocuments({
        $or: [{ "images.mediaId": mediaId }, { "ogImage.mediaId": mediaId }],
      }),
      TrustedBrandModel.countDocuments({ logoMediaId: mediaId }),
    ]);
  return { blogCount, authorCount, testimonialCount, teamCount, projectCount, trustedBrandCount };
}

export async function deleteMediaAsset(id: string) {
  const doc = await MediaAssetModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Media asset not found.");
  const usageDetails = await mediaUsageDetails(id);
  const usage = Object.values(usageDetails).reduce((total, count) => total + count, 0);
  if (usage > 0) {
    const trustedBrandMessage = usageDetails.trustedBrandCount
      ? ` Used by ${usageDetails.trustedBrandCount} trusted brand logo${
          usageDetails.trustedBrandCount === 1 ? "" : "s"
        }.`
      : "";
    await createNotification({
      type: "media.delete_blocked",
      title: "Media deletion blocked",
      body: `The asset is still referenced by content.${trustedBrandMessage}`,
      href: "/admin/media",
    });
    throw new ApiError(
      409,
      "CONFLICT",
      `Media asset is still referenced by content.${trustedBrandMessage}`,
    );
  }
  await getMediaStorageAdapter().delete(doc.storageKey);
  await doc.deleteOne();
}

export async function bulkDeleteMediaAssets(ids: string[]) {
  for (const id of ids) await deleteMediaAsset(id);
}

// Categories ---------------------------------------------------------------

export async function listBlogCategories(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = searchOr(options.search, ["name", "description"]);
  const [rows, total] = await Promise.all([
    BlogCategoryModel.find(filter).sort({ displayOrder: 1, name: 1 }).skip(skip).limit(pageSize),
    BlogCategoryModel.countDocuments(filter),
  ]);
  const counts = await Promise.all(
    rows.map((row) => BlogPostModel.countDocuments({ categoryId: row._id })),
  );
  return {
    rows: rows.map((row, index) => blogCategoryRecord(row, counts[index])),
    page,
    pageSize,
    total,
  };
}

export async function createBlogCategory(input: BlogCategoryInput, userId: string) {
  try {
    const doc = await BlogCategoryModel.create({
      ...input,
      normalizedName: normalizeName(input.name),
      createdBy: userId,
      updatedBy: userId,
    });
    return blogCategoryRecord(doc);
  } catch (error) {
    duplicateError(error, "Blog category");
  }
}

export async function updateBlogCategory(
  id: string,
  input: Partial<BlogCategoryInput>,
  userId: string,
) {
  const patch = {
    ...input,
    ...(input.name ? { normalizedName: normalizeName(input.name) } : {}),
    updatedBy: userId,
  };
  try {
    const doc = await BlogCategoryModel.findByIdAndUpdate(id, patch, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog category not found.");
    return blogCategoryRecord(doc, await BlogPostModel.countDocuments({ categoryId: doc._id }));
  } catch (error) {
    duplicateError(error, "Blog category");
  }
}

export async function deleteBlogCategory(id: string, reassignToCategoryId?: string) {
  const usage = await BlogPostModel.countDocuments({ categoryId: id });
  if (usage > 0 && !reassignToCategoryId) {
    throw new ApiError(
      409,
      "CONFLICT",
      "Category is used by posts. Choose a replacement category first.",
    );
  }
  if (usage > 0 && reassignToCategoryId) {
    await BlogPostModel.updateMany(
      { categoryId: id },
      { $set: { categoryId: reassignToCategoryId } },
    );
  }
  await BlogCategoryModel.findByIdAndDelete(id);
}

// Tags ---------------------------------------------------------------------

export async function listBlogTags(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = searchOr(options.search, ["name", "description"]);
  const [rows, total] = await Promise.all([
    BlogTagModel.find(filter).sort({ name: 1 }).skip(skip).limit(pageSize),
    BlogTagModel.countDocuments(filter),
  ]);
  const counts = await Promise.all(
    rows.map((row) => BlogPostModel.countDocuments({ tagIds: row._id })),
  );
  return {
    rows: rows.map((row, index) => blogTagRecord(row, counts[index])),
    page,
    pageSize,
    total,
  };
}

export async function createBlogTag(input: BlogTagInput, userId: string) {
  try {
    const doc = await BlogTagModel.create({
      ...input,
      normalizedName: normalizeName(input.name),
      createdBy: userId,
      updatedBy: userId,
    });
    return blogTagRecord(doc);
  } catch (error) {
    duplicateError(error, "Blog tag");
  }
}

export async function updateBlogTag(id: string, input: Partial<BlogTagInput>, userId: string) {
  try {
    const doc = await BlogTagModel.findByIdAndUpdate(
      id,
      {
        ...input,
        ...(input.name ? { normalizedName: normalizeName(input.name) } : {}),
        updatedBy: userId,
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog tag not found.");
    return blogTagRecord(doc, await BlogPostModel.countDocuments({ tagIds: doc._id }));
  } catch (error) {
    duplicateError(error, "Blog tag");
  }
}

export async function deleteBlogTag(id: string) {
  await BlogPostModel.updateMany({ tagIds: id }, { $pull: { tagIds: id } });
  await BlogTagModel.findByIdAndDelete(id);
}

export async function mergeBlogTags(sourceTagIds: string[], targetTagId: string) {
  await BlogPostModel.updateMany(
    { tagIds: { $in: sourceTagIds } },
    { $addToSet: { tagIds: targetTagId } },
  );
  await BlogPostModel.updateMany({}, { $pull: { tagIds: { $in: sourceTagIds } } });
  await BlogTagModel.deleteMany({ _id: { $in: sourceTagIds } });
}

// Authors ------------------------------------------------------------------

export async function listBlogAuthors(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = {
    ...searchOr(options.search, ["name", "jobTitle", "shortBio", "expertise"]),
    ...(options.active !== undefined ? { active: options.active } : {}),
  };
  const [rows, total] = await Promise.all([
    BlogAuthorModel.find(filter).sort({ featured: -1, name: 1 }).skip(skip).limit(pageSize),
    BlogAuthorModel.countDocuments(filter),
  ]);
  const counts = await Promise.all(
    rows.map((row) => BlogPostModel.countDocuments({ authorId: row._id })),
  );
  return {
    rows: rows.map((row, index) => blogAuthorRecord(row, counts[index])),
    page,
    pageSize,
    total,
  };
}

export async function createBlogAuthor(input: BlogAuthorInput, userId: string) {
  try {
    const doc = await BlogAuthorModel.create({
      ...input,
      avatar: mediaPatch(input.avatar),
      userId: optionalObjectId(input.userId),
      createdBy: userId,
      updatedBy: userId,
    });
    return blogAuthorRecord(doc);
  } catch (error) {
    duplicateError(error, "Blog author");
  }
}

export async function updateBlogAuthor(
  id: string,
  input: Partial<BlogAuthorInput>,
  userId: string,
) {
  try {
    const doc = await BlogAuthorModel.findByIdAndUpdate(
      id,
      {
        ...input,
        ...(input.avatar !== undefined ? { avatar: mediaPatch(input.avatar) } : {}),
        ...(input.userId !== undefined ? { userId: optionalObjectId(input.userId) } : {}),
        updatedBy: userId,
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog author not found.");
    return blogAuthorRecord(doc, await BlogPostModel.countDocuments({ authorId: doc._id }));
  } catch (error) {
    duplicateError(error, "Blog author");
  }
}

export async function deleteBlogAuthor(id: string, reassignToAuthorId?: string) {
  const publishedUsage = await BlogPostModel.countDocuments({ authorId: id, status: "published" });
  const anyUsage = await BlogPostModel.countDocuments({ authorId: id });
  if (anyUsage > 0 && !reassignToAuthorId) {
    throw new ApiError(
      409,
      "CONFLICT",
      publishedUsage > 0
        ? "Author is used by published posts. Choose a replacement author first."
        : "Author is used by posts. Choose a replacement author first.",
    );
  }
  if (anyUsage > 0 && reassignToAuthorId) {
    await BlogPostModel.updateMany({ authorId: id }, { $set: { authorId: reassignToAuthorId } });
  }
  await BlogAuthorModel.findByIdAndDelete(id);
}

// Blog posts ---------------------------------------------------------------

export async function listBlogPosts(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["title", "excerpt"]),
    ...(options.status ? { status: options.status } : {}),
    ...(options.category ? { categoryId: options.category } : {}),
    ...(options.author ? { authorId: options.author } : {}),
    ...(options.tag ? { tagIds: options.tag } : {}),
    ...(options.featured !== undefined ? { featured: options.featured } : {}),
  };
  const sort: Record<string, 1 | -1> =
    options.sort === "title"
      ? { title: 1 }
      : options.sort === "published"
        ? { publishedAt: -1 }
        : { updatedAt: -1 };
  const [rows, total] = await Promise.all([
    BlogPostModel.find(filter).sort(sort).skip(skip).limit(pageSize),
    BlogPostModel.countDocuments(filter),
  ]);
  return { rows: await enrichBlogPosts(rows), page, pageSize, total };
}

export async function getBlogPost(id: string) {
  const doc = await BlogPostModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
  return (await enrichBlogPosts([doc]))[0];
}

export async function createBlogPost(input: BlogPostInput, userId: string) {
  const patch = normalizeBlogPost(input, userId);
  try {
    const doc = await BlogPostModel.create({ ...patch, createdBy: userId });
    await notifyBlogState(doc.status, doc._id.toString(), doc.title, userId);
    return (await enrichBlogPosts([doc]))[0];
  } catch (error) {
    duplicateError(error, "Blog post");
  }
}

export async function updateBlogPost(id: string, input: Partial<BlogPostInput>, userId: string) {
  const existing = await BlogPostModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
  const merged = {
    title: existing.title,
    slug: existing.slug,
    excerpt: existing.excerpt,
    content: blocksFromExisting(existing.content),
    featuredImage: existing.featuredImage as never,
    authorId: existing.authorId.toString(),
    categoryId: existing.categoryId.toString(),
    tagIds: existing.tagIds.map((tagId) => tagId.toString()),
    status: existing.status,
    featured: existing.featured,
    indexable: existing.indexable,
    publishedAt: existing.publishedAt?.toISOString() ?? "",
    scheduledAt: existing.scheduledAt?.toISOString() ?? "",
    readingTime: existing.readingTime,
    keyTakeaways: existing.keyTakeaways,
    faqs: existing.faqs,
    relatedPostIds: existing.relatedPostIds.map((postId) => postId.toString()),
    seo: existing.seo ?? {},
    ...input,
  } as BlogPostInput;
  const next = normalizeBlogPost(merged, userId, id);
  try {
    const doc = await BlogPostModel.findByIdAndUpdate(id, next, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
    await notifyBlogState(doc.status, doc._id.toString(), doc.title, userId);
    return (await enrichBlogPosts([doc]))[0];
  } catch (error) {
    duplicateError(error, "Blog post");
  }
}

function blocksFromExisting(value: unknown): BlogPostInput["content"] {
  if (!Array.isArray(value)) return [];
  return value.map((block) => JSON.parse(JSON.stringify(block)));
}

async function notifyBlogState(status: string, id: string, title: string, userId: string) {
  if (status === "review") {
    await createNotification({
      type: "blog.review",
      title: "Blog submitted for review",
      body: title,
      href: `/admin/blog/${id}`,
      userId,
    });
  }
  if (status === "scheduled") {
    await createNotification({
      type: "blog.scheduled",
      title: "Blog scheduled",
      body: title,
      href: `/admin/blog/${id}`,
      userId,
    });
  }
  if (status === "published") {
    await createNotification({
      type: "blog.published",
      title: "Blog published",
      body: title,
      href: `/admin/blog/${id}`,
      userId,
    });
  }
}

export async function deleteBlogPost(id: string, userId?: string) {
  const doc = await BlogPostModel.findByIdAndDelete(id);
  if (doc) {
    await createNotification({
      type: "blog.deleted",
      title: "Blog post deleted",
      href: "/admin/blog",
      userId,
    });
  }
}

export async function duplicateBlogPost(id: string, userId: string) {
  const doc = await BlogPostModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
  const copy = doc.toObject();
  delete (copy as { _id?: unknown })._id;
  const nextSlug = `${doc.slug}-copy-${Date.now().toString(36).slice(-4)}`;
  const duplicate = await BlogPostModel.create({
    ...copy,
    title: `${doc.title} (Copy)`,
    slug: nextSlug,
    status: "draft",
    featured: false,
    publishedAt: undefined,
    scheduledAt: undefined,
    createdBy: userId,
    updatedBy: userId,
  });
  return (await enrichBlogPosts([duplicate]))[0];
}

export async function bulkBlogPosts(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
  userId?: string,
) {
  if (remove) {
    await BlogPostModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  const next = { ...(patch ?? {}) };
  if (next.status === "published" && !next.publishedAt) next.publishedAt = new Date();
  if (next.status !== "scheduled") next.scheduledAt = undefined;
  await BlogPostModel.updateMany({ _id: { $in: ids } }, { $set: next }, { runValidators: true });
  if (next.status === "published") {
    await createNotification({
      type: "blog.bulk_published",
      title: "Blog posts bulk published",
      body: `${ids.length} posts`,
      href: "/admin/blog",
      userId,
    });
  }
}

export async function listPublishedBlogPosts(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const now = new Date();
  const base: Record<string, unknown> = {
    status: "published",
    publishedAt: { $lte: now },
  };
  if (options.category) {
    const category = await BlogCategoryModel.findOne({ slug: options.category, published: true });
    if (!category) return { rows: [], page, pageSize, total: 0 };
    base.categoryId = category._id;
  }
  if (options.tag) {
    const tag = await BlogTagModel.findOne({ slug: options.tag });
    if (!tag) return { rows: [], page, pageSize, total: 0 };
    base.tagIds = tag._id;
  }
  const filter = { ...base, ...searchOr(options.search, ["title", "excerpt"]) };
  const [rows, total] = await Promise.all([
    BlogPostModel.find(filter).sort({ featured: -1, publishedAt: -1 }).skip(skip).limit(pageSize),
    BlogPostModel.countDocuments(filter),
  ]);
  return { rows: await enrichBlogPosts(rows), page, pageSize, total };
}

export async function getPublishedBlogPostBySlug(slug: string) {
  const doc = await BlogPostModel.findOne({
    slug,
    status: "published",
    publishedAt: { $lte: new Date() },
  });
  if (!doc) return null;
  return (await enrichBlogPosts([doc]))[0];
}

export async function getRelatedPublishedBlogPosts(
  postId: string,
  categoryId?: string,
  tagIds: string[] = [],
) {
  const explicit = await BlogPostModel.findById(postId);
  const explicitIds = (explicit?.relatedPostIds ?? []).map((id) => id.toString());
  const rows = explicitIds.length
    ? await BlogPostModel.find({
        _id: { $in: explicitIds },
        status: "published",
        publishedAt: { $lte: new Date() },
      }).limit(3)
    : await BlogPostModel.find({
        _id: { $ne: postId },
        status: "published",
        publishedAt: { $lte: new Date() },
        $or: [
          ...(categoryId ? [{ categoryId }] : []),
          ...(tagIds.length ? [{ tagIds: { $in: tagIds } }] : []),
        ],
      })
        .sort({ publishedAt: -1 })
        .limit(3);
  return enrichBlogPosts(rows);
}

export async function listPublicBlogTaxonomy() {
  const [categories, tags] = await Promise.all([
    BlogCategoryModel.find({ published: true }).sort({ displayOrder: 1, name: 1 }),
    BlogTagModel.find({}).sort({ name: 1 }),
  ]);
  return {
    categories: categories.map((category) => blogCategoryRecord(category)),
    tags: tags.map((tag) => blogTagRecord(tag)),
  };
}

// Testimonials -------------------------------------------------------------

export async function listTestimonials(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = {
    ...searchOr(options.search, ["clientName", "company", "review", "country"]),
    ...(options.published !== undefined ? { published: options.published } : {}),
    ...(options.featured !== undefined ? { featured: options.featured } : {}),
    ...(options.category ? { serviceId: options.category } : {}),
    ...(options.author ? { projectId: options.author } : {}),
  };
  const [rows, total] = await Promise.all([
    TestimonialModel.find(filter)
      .sort({ displayOrder: 1, updatedAt: -1 })
      .skip(skip)
      .limit(pageSize),
    TestimonialModel.countDocuments(filter),
  ]);
  return { rows: rows.map(testimonialRecord), page, pageSize, total };
}

export async function createTestimonial(input: TestimonialInput, userId: string) {
  const doc = await TestimonialModel.create({
    ...input,
    avatar: mediaPatch(input.avatar),
    serviceId: optionalObjectId(input.serviceId),
    projectId: optionalObjectId(input.projectId),
    createdBy: userId,
    updatedBy: userId,
  });
  if (!doc.published) {
    await createNotification({
      type: "testimonial.awaiting_publication",
      title: "Testimonial awaiting publication",
      href: `/admin/testimonials/${doc._id}`,
      userId,
    });
  }
  return testimonialRecord(doc);
}

export async function updateTestimonial(
  id: string,
  input: Partial<TestimonialInput>,
  userId: string,
) {
  const doc = await TestimonialModel.findByIdAndUpdate(
    id,
    {
      ...input,
      ...(input.avatar !== undefined ? { avatar: mediaPatch(input.avatar) } : {}),
      ...(input.serviceId !== undefined ? { serviceId: optionalObjectId(input.serviceId) } : {}),
      ...(input.projectId !== undefined ? { projectId: optionalObjectId(input.projectId) } : {}),
      updatedBy: userId,
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Testimonial not found.");
  return testimonialRecord(doc);
}

export async function deleteTestimonial(id: string) {
  await TestimonialModel.findByIdAndDelete(id);
}

export async function bulkTestimonials(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await TestimonialModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  await TestimonialModel.updateMany(
    { _id: { $in: ids } },
    { $set: patch ?? {} },
    { runValidators: true },
  );
}

export async function listPublishedTestimonials(limit = 12) {
  const rows = await TestimonialModel.find({ published: true })
    .sort({ featured: -1, displayOrder: 1, updatedAt: -1 })
    .limit(limit);
  return rows.map(testimonialRecord);
}

// Team ---------------------------------------------------------------------

export async function listTeamMembers(options: ContentListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = {
    ...searchOr(options.search, ["name", "role", "department", "shortBio", "skills"]),
    ...(options.active !== undefined ? { active: options.active } : {}),
    ...(options.featured !== undefined ? { featured: options.featured } : {}),
    ...(options.category ? { department: options.category } : {}),
  };
  const [rows, total] = await Promise.all([
    TeamMemberModel.find(filter).sort({ displayOrder: 1, name: 1 }).skip(skip).limit(pageSize),
    TeamMemberModel.countDocuments(filter),
  ]);
  return { rows: rows.map(teamMemberRecord), page, pageSize, total };
}

export async function createTeamMember(input: TeamMemberInput, userId: string) {
  try {
    const doc = await TeamMemberModel.create({
      ...input,
      photo: mediaPatch(input.photo),
      createdBy: userId,
      updatedBy: userId,
    });
    return teamMemberRecord(doc);
  } catch (error) {
    duplicateError(error, "Team member");
  }
}

export async function updateTeamMember(
  id: string,
  input: Partial<TeamMemberInput>,
  userId: string,
) {
  try {
    const doc = await TeamMemberModel.findByIdAndUpdate(
      id,
      {
        ...input,
        ...(input.photo !== undefined ? { photo: mediaPatch(input.photo) } : {}),
        updatedBy: userId,
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!doc) throw new ApiError(404, "NOT_FOUND", "Team member not found.");
    return teamMemberRecord(doc);
  } catch (error) {
    duplicateError(error, "Team member");
  }
}

export async function deleteTeamMember(id: string) {
  await TeamMemberModel.findByIdAndDelete(id);
}

export async function bulkTeamMembers(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await TeamMemberModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  const next = { ...(patch ?? {}) };
  if (next.featured === true) next.active = true;
  await TeamMemberModel.updateMany({ _id: { $in: ids } }, { $set: next }, { runValidators: true });
}

export async function listPublicTeamMembers() {
  const rows = await TeamMemberModel.find({ active: true }).sort({
    featured: -1,
    displayOrder: 1,
    name: 1,
  });
  return rows.map(teamMemberRecord);
}

// Dashboard ----------------------------------------------------------------

export async function getContentDashboardStats() {
  const [
    draftPosts,
    reviewPosts,
    scheduledPosts,
    publishedPosts,
    publishedTestimonials,
    activeTeamMembers,
    mediaAssetCount,
    recentlyUpdatedProjects,
    recentNotifications,
  ] = await Promise.all([
    BlogPostModel.countDocuments({ status: "draft" }),
    BlogPostModel.countDocuments({ status: "review" }),
    BlogPostModel.countDocuments({ status: "scheduled" }),
    BlogPostModel.countDocuments({ status: "published" }),
    TestimonialModel.countDocuments({ published: true }),
    TeamMemberModel.countDocuments({ active: true }),
    MediaAssetModel.countDocuments({}),
    ProjectModel.find({}).sort({ updatedAt: -1 }).limit(5),
    AdminNotificationModel.find({}).sort({ createdAt: -1 }).limit(6),
  ]);

  return {
    draftPosts,
    reviewPosts,
    scheduledPosts,
    publishedPosts,
    publishedTestimonials,
    activeTeamMembers,
    mediaAssetCount,
    recentlyUpdatedProjects: recentlyUpdatedProjects.map((project) => ({
      id: project._id.toString(),
      title: project.title,
      updatedAt: project.updatedAt?.toISOString?.() ?? "",
    })),
    recentContentActivity: recentNotifications.map((notification) => ({
      id: notification._id.toString(),
      type: notification.type,
      title: notification.title,
      body: notification.sensitive ? "" : (notification.body ?? ""),
      href: notification.href,
      createdAt: notification.createdAt?.toISOString?.() ?? "",
    })),
  };
}

export async function publishScheduledBlogPosts() {
  const due = await BlogPostModel.find({
    status: "scheduled",
    scheduledAt: { $lte: new Date() },
  });
  if (!due.length) return { published: 0 };
  await BlogPostModel.updateMany(
    { _id: { $in: due.map((post) => post._id) } },
    { $set: { status: "published", publishedAt: new Date() }, $unset: { scheduledAt: "" } },
  );
  return { published: due.length };
}

export { toSlug };
