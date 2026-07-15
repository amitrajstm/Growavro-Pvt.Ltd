import { z } from "zod";

const BLOG_POST_STATUSES = ["draft", "review", "scheduled", "published", "archived"] as const;
const MEDIA_ASSET_CATEGORIES = [
  "image",
  "document",
  "blog",
  "project",
  "team",
  "testimonial",
  "seo",
  "other",
] as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid MongoDB id");
const slug = z
  .string()
  .trim()
  .min(2)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
const optionalUrl = z
  .string()
  .trim()
  .refine(
    (value) =>
      !value ||
      value.startsWith("/") ||
      /^https?:\/\/[^\s<>"']+$/i.test(value) ||
      /^mailto:[^\s<>"']+$/i.test(value) ||
      /^tel:[+\d][\d\s().-]+$/i.test(value),
    "Enter a safe URL",
  )
  .optional()
  .or(z.literal(""));

export const mediaReferenceInputSchema = z
  .object({
    mediaId: objectId.optional().or(z.literal("")),
    url: optionalUrl,
    altText: z.string().trim().max(220).optional().or(z.literal("")),
    caption: z.string().trim().max(320).optional().or(z.literal("")),
  })
  .partial()
  .optional();

export const richContentBlockInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: z.enum([
    "paragraph",
    "h2",
    "h3",
    "bulleted-list",
    "numbered-list",
    "blockquote",
    "image",
    "code",
    "separator",
    "callout",
    "direct-answer",
    "key-takeaway",
    "faq",
  ]),
  text: z.string().trim().max(12000).optional().or(z.literal("")),
  items: z.array(z.string().trim().max(400)).default([]),
  language: z.string().trim().max(40).optional().or(z.literal("")),
  href: optionalUrl,
  media: mediaReferenceInputSchema,
  question: z.string().trim().max(300).optional().or(z.literal("")),
  answer: z.string().trim().max(3000).optional().or(z.literal("")),
});

const seoInputSchema = z
  .object({
    title: z.string().trim().max(70).optional().or(z.literal("")),
    description: z.string().trim().max(170).optional().or(z.literal("")),
    canonicalOverride: optionalUrl,
    ogTitle: z.string().trim().max(90).optional().or(z.literal("")),
    ogDescription: z.string().trim().max(220).optional().or(z.literal("")),
    ogImage: mediaReferenceInputSchema,
  })
  .default({});

export const blogCategoryInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug,
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  seoTitle: z.string().trim().max(70).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(170).optional().or(z.literal("")),
  published: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const blogTagInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug,
  description: z.string().trim().max(800).optional().or(z.literal("")),
});

const socialLinksInputSchema = z
  .object({
    linkedin: optionalUrl,
    github: optionalUrl,
    x: optionalUrl,
    website: optionalUrl,
  })
  .default({});

export const blogAuthorInputSchema = z.object({
  name: z.string().trim().min(2).max(140),
  slug,
  avatar: mediaReferenceInputSchema,
  jobTitle: z.string().trim().max(160).optional().or(z.literal("")),
  shortBio: z.string().trim().max(360).optional().or(z.literal("")),
  fullBio: z.string().trim().max(5000).optional().or(z.literal("")),
  expertise: z.array(z.string().trim().min(1).max(120)).default([]),
  socialLinks: socialLinksInputSchema,
  active: z.boolean().default(true),
  featured: z.boolean().default(false),
  userId: objectId.optional().or(z.literal("")),
});

const blogPostBaseSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug,
  excerpt: z.string().trim().min(20).max(500),
  content: z.array(richContentBlockInputSchema).min(1, "Content is required"),
  featuredImage: mediaReferenceInputSchema,
  authorId: objectId,
  categoryId: objectId,
  tagIds: z.array(objectId).default([]),
  status: z.enum(BLOG_POST_STATUSES).default("draft"),
  featured: z.boolean().default(false),
  indexable: z.boolean().default(true),
  publishedAt: z.string().datetime().optional().or(z.literal("")),
  scheduledAt: z.string().datetime().optional().or(z.literal("")),
  readingTime: z.number().int().min(1).max(120).default(1),
  keyTakeaways: z.array(z.string().trim().min(1).max(240)).default([]),
  faqs: z
    .array(
      z.object({ q: z.string().trim().min(1).max(300), a: z.string().trim().min(1).max(3000) }),
    )
    .default([]),
  relatedPostIds: z.array(objectId).default([]),
  seo: seoInputSchema,
});

export const blogPostPatchSchema = blogPostBaseSchema.partial();

export const blogPostInputSchema = blogPostBaseSchema.superRefine((value, ctx) => {
  const nonEmptyBlocks = value.content.filter((block) => {
    if (block.type === "separator") return true;
    if (block.type === "image") return Boolean(block.media?.mediaId || block.media?.url);
    if (block.type === "faq") return Boolean(block.question && block.answer);
    return Boolean(block.text || block.items.length);
  });
  if (!nonEmptyBlocks.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["content"],
      message: "Content is required",
    });
  }
  if (value.status === "scheduled") {
    if (!value.scheduledAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledAt"],
        message: "Scheduled date is required",
      });
    } else if (new Date(value.scheduledAt) <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledAt"],
        message: "Scheduled date must be in the future",
      });
    }
  }
  if (value.status === "published" && !value.publishedAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["publishedAt"],
      message: "Published posts need a publish date",
    });
  }
  if (new Set(value.relatedPostIds).size !== value.relatedPostIds.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["relatedPostIds"],
      message: "Related posts must be unique",
    });
  }
});

export const testimonialInputSchema = z.object({
  clientName: z.string().trim().min(2).max(140),
  clientRole: z.string().trim().max(140).optional().or(z.literal("")),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  country: z.string().trim().max(120).optional().or(z.literal("")),
  avatar: mediaReferenceInputSchema,
  review: z.string().trim().min(10).max(2400),
  rating: z
    .number()
    .int()
    .min(1)
    .max(5)
    .optional()
    .or(z.nan().transform(() => undefined)),
  serviceId: objectId.optional().or(z.literal("")),
  projectId: objectId.optional().or(z.literal("")),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

const teamMemberBaseSchema = z.object({
  name: z.string().trim().min(2).max(140),
  slug,
  role: z.string().trim().min(2).max(160),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  photo: mediaReferenceInputSchema,
  shortBio: z.string().trim().min(10).max(480),
  fullBio: z.string().trim().max(5000).optional().or(z.literal("")),
  skills: z.array(z.string().trim().min(1).max(120)).default([]),
  socialLinks: socialLinksInputSchema,
  active: z.boolean().default(false),
  featured: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const teamMemberPatchSchema = teamMemberBaseSchema.partial();

export const teamMemberInputSchema = teamMemberBaseSchema.superRefine((value, ctx) => {
  if (value.featured && !value.active) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["featured"],
      message: "Featured team members must be active",
    });
  }
});

export const mediaMetadataInputSchema = z.object({
  altText: z.string().trim().max(220).optional().or(z.literal("")),
  caption: z.string().trim().max(320).optional().or(z.literal("")),
  folder: z.string().trim().max(160).optional().or(z.literal("")),
  category: z.enum(MEDIA_ASSET_CATEGORIES).default("other"),
});

export const bulkActionSchema = z.object({
  ids: z.array(objectId).min(1),
  patch: z.record(z.unknown()).optional(),
  delete: z.boolean().optional(),
});

export const categoryDeleteSchema = z.object({
  reassignToCategoryId: objectId.optional(),
});

export const authorDeleteSchema = z.object({
  reassignToAuthorId: objectId.optional(),
});

export const tagMergeSchema = z.object({
  sourceTagIds: z.array(objectId).min(1),
  targetTagId: objectId,
});

export type BlogPostInput = z.infer<typeof blogPostInputSchema>;
export type BlogCategoryInput = z.infer<typeof blogCategoryInputSchema>;
export type BlogTagInput = z.infer<typeof blogTagInputSchema>;
export type BlogAuthorInput = z.infer<typeof blogAuthorInputSchema>;
export type TestimonialInput = z.infer<typeof testimonialInputSchema>;
export type TeamMemberInput = z.infer<typeof teamMemberInputSchema>;
