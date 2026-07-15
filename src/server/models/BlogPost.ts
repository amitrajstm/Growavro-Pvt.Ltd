import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import {
  faqSchema,
  mediaReferenceSchema,
  richContentBlockSchema,
  seoSchema,
} from "./ContentShared";

const { Schema, model, models } = mongoose;

export const BLOG_POST_STATUSES = [
  "draft",
  "review",
  "scheduled",
  "published",
  "archived",
] as const;

const blogPostSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    excerpt: { type: String, required: true, trim: true, maxlength: 500 },
    content: { type: [richContentBlockSchema], default: [] },
    featuredImage: { type: mediaReferenceSchema, default: undefined },
    authorId: { type: Schema.Types.ObjectId, ref: "BlogAuthor", required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "BlogCategory", required: true, index: true },
    tagIds: { type: [Schema.Types.ObjectId], ref: "BlogTag", default: [] },
    status: { type: String, enum: BLOG_POST_STATUSES, default: "draft", index: true },
    featured: { type: Boolean, default: false, index: true },
    indexable: { type: Boolean, default: true },
    publishedAt: { type: Date, index: true },
    scheduledAt: { type: Date, index: true },
    readingTime: { type: Number, min: 1, default: 1 },
    keyTakeaways: { type: [String], default: [] },
    faqs: { type: [faqSchema], default: [] },
    relatedPostIds: { type: [Schema.Types.ObjectId], ref: "BlogPost", default: [] },
    seo: { type: seoSchema, default: undefined },
    seedSource: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

blogPostSchema.index({ slug: 1 }, { unique: true });
blogPostSchema.index({ status: 1, publishedAt: -1 });
blogPostSchema.index({ status: 1, scheduledAt: 1 });
blogPostSchema.index({ categoryId: 1, status: 1, publishedAt: -1 });
blogPostSchema.index({ authorId: 1, status: 1, publishedAt: -1 });
blogPostSchema.index({ featured: 1, status: 1, publishedAt: -1 });
blogPostSchema.index({ tagIds: 1, status: 1, publishedAt: -1 });
blogPostSchema.index({ title: "text", excerpt: "text" });

export type BlogPostDocument = InferSchemaType<typeof blogPostSchema> & { _id: Types.ObjectId };
export type BlogPostStatus = (typeof BLOG_POST_STATUSES)[number];

export const BlogPostModel =
  (models.BlogPost as Model<BlogPostDocument> | undefined) ??
  model<BlogPostDocument>("BlogPost", blogPostSchema);
