export interface MediaReferenceRecord {
  mediaId?: string;
  url?: string;
  altText?: string;
  caption?: string;
  fileName?: string;
  originalName?: string;
  mimeType?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
}

export interface RichContentBlockRecord {
  id: string;
  type:
    | "paragraph"
    | "h2"
    | "h3"
    | "bulleted-list"
    | "numbered-list"
    | "blockquote"
    | "image"
    | "code"
    | "separator"
    | "callout"
    | "direct-answer"
    | "key-takeaway"
    | "faq";
  text?: string;
  items?: string[];
  language?: string;
  href?: string;
  media?: MediaReferenceRecord;
  question?: string;
  answer?: string;
}

export interface MediaAssetRecord {
  id: string;
  fileName: string;
  originalName: string;
  storageKey: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  caption: string;
  folder: string;
  category: "image" | "document" | "blog" | "project" | "team" | "testimonial" | "seo" | "other";
  usageCount: number;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlogCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  published: boolean;
  displayOrder: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlogTagRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlogAuthorRecord {
  id: string;
  name: string;
  slug: string;
  avatar?: MediaReferenceRecord;
  jobTitle: string;
  shortBio: string;
  fullBio: string;
  expertise: string[];
  socialLinks: Record<string, string | null | undefined>;
  active: boolean;
  featured: boolean;
  userId?: string;
  initials: string;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
}

export type BlogPostStatus = "draft" | "review" | "scheduled" | "published" | "archived";

export interface BlogPostRecord {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: RichContentBlockRecord[];
  featuredImage?: MediaReferenceRecord;
  authorId: string;
  author?: BlogAuthorRecord;
  categoryId: string;
  category?: BlogCategoryRecord;
  tagIds: string[];
  tags: BlogTagRecord[];
  status: BlogPostStatus;
  featured: boolean;
  indexable: boolean;
  publishedAt?: string;
  scheduledAt?: string;
  readingTime: number;
  keyTakeaways: string[];
  faqs: { q: string; a: string }[];
  relatedPostIds: string[];
  seo: {
    title?: string;
    description?: string;
    canonicalOverride?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: MediaReferenceRecord;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TestimonialRecord {
  id: string;
  clientName: string;
  clientRole: string;
  company: string;
  country: string;
  avatar?: MediaReferenceRecord;
  review: string;
  rating?: number | null;
  serviceId?: string;
  projectId?: string;
  featured: boolean;
  published: boolean;
  displayOrder: number;
  initials: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  slug: string;
  role: string;
  department: string;
  photo?: MediaReferenceRecord;
  shortBio: string;
  fullBio: string;
  skills: string[];
  socialLinks: Record<string, string | null | undefined>;
  active: boolean;
  featured: boolean;
  displayOrder: number;
  initials: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentDashboardStats {
  draftPosts: number;
  reviewPosts: number;
  scheduledPosts: number;
  publishedPosts: number;
  publishedTestimonials: number;
  activeTeamMembers: number;
  mediaAssetCount: number;
  recentlyUpdatedProjects: { id: string; title: string; updatedAt: string }[];
  recentContentActivity: {
    id: string;
    type: string;
    title: string;
    body: string;
    href: string;
    createdAt: string;
  }[];
}
