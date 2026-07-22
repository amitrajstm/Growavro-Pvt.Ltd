import { createServerFn } from "@tanstack/react-start";
import type { BlogCardPost } from "@/components/shared/BlogCard";
import type { PublicProjectCard } from "@/components/shared/ProjectCard";
import type {
  BlogPostRecord,
  TeamMemberRecord,
  TestimonialRecord,
} from "@/features/admin/content-types";
import type { TrustedBrandRecord } from "@/features/admin/phase2d-types";
import { connectMongo } from "@/server/db/mongodb";
import { ProjectModel, type ProjectDocument } from "@/server/models/Project";
import { TestimonialModel } from "@/server/models/Testimonial";
import { testimonialRecord } from "@/server/serializers/content";
import {
  getPublishedBlogPostBySlug,
  getRelatedPublishedBlogPosts,
  listPublicBlogTaxonomy,
  listPublicTeamMembers,
  listPublishedBlogPosts,
  listPublishedTestimonials,
} from "@/server/services/content.service";
import { listPublicTrustedBrands } from "@/server/services/phase-2d.service";

export interface HomepageTestimonial {
  name: string;
  role: string;
  company: string;
  country: string;
  rating: number;
  initials: string;
  service: string;
  quote: string;
}

export interface PublicProjectDetail extends PublicProjectCard {
  challenge: string;
  solution: string;
  features: string[];
  stats: { label: string; value: string }[];
  timeline: { phase: string; date: string }[];
  testimonial?: TestimonialRecord;
}

export type PublicTrustedBrand = Pick<
  TrustedBrandRecord,
  "id" | "name" | "logoUrl" | "websiteUrl" | "altText" | "active" | "displayOrder" | "openInNewTab"
> & {
  logoWidth?: number;
  logoHeight?: number;
};

function slugInput(data: unknown): { slug: string } {
  if (!data || typeof data !== "object") return { slug: "" };
  const slug = (data as { slug?: unknown }).slug;
  return { slug: typeof slug === "string" ? slug : "" };
}

export const getHomepageTestimonials = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await connectMongo();
    const testimonials = await listPublishedTestimonials(12);
    return { testimonials: (testimonials as TestimonialRecord[]).map(toHomepageTestimonial) };
  } catch (error) {
    console.error(error);
    return { testimonials: [] as HomepageTestimonial[] };
  }
});

export const getHomepageData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await connectMongo();
    const [testimonials, trustedBrands] = await Promise.all([
      listPublishedTestimonials(12),
      listPublicTrustedBrands(),
    ]);
    return {
      testimonials: (testimonials as TestimonialRecord[]).map(toHomepageTestimonial),
      trustedBrands: (trustedBrands as TrustedBrandRecord[]).map(toPublicTrustedBrand),
    };
  } catch (error) {
    console.error(error);
    return {
      testimonials: [] as HomepageTestimonial[],
      trustedBrands: [] as PublicTrustedBrand[],
    };
  }
});

export const getAboutTeamMembers = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await connectMongo();
    return { team: (await listPublicTeamMembers()) as TeamMemberRecord[] };
  } catch (error) {
    console.error(error);
    return { team: [] as TeamMemberRecord[] };
  }
});

export const getBlogIndexData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await connectMongo();
    const [list, taxonomy] = await Promise.all([
      listPublishedBlogPosts({ pageSize: 30 }),
      listPublicBlogTaxonomy(),
    ]);
    return {
      posts: (list.rows as BlogPostRecord[]).map(toBlogCardPost),
      categories: taxonomy.categories.map((category) => category.name),
    };
  } catch (error) {
    console.error(error);
    return { posts: [] as BlogCardPost[], categories: [] as string[] };
  }
});

export const getBlogDetailData = createServerFn({ method: "GET" })
  .validator(slugInput)
  .handler(async ({ data }) => {
    try {
      if (!data.slug) return null;
      await connectMongo();
      const post = await getPublishedBlogPostBySlug(data.slug);
      if (!post) return null;
      const typedPost = post as BlogPostRecord;
      const related = await getRelatedPublishedBlogPosts(
        typedPost.id,
        typedPost.categoryId,
        typedPost.tagIds,
      );
      return { post: typedPost, related: (related as BlogPostRecord[]).map(toBlogCardPost) };
    } catch (error) {
      console.error(error);
      return null;
    }
  });

export const getProjectsIndexData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await connectMongo();
    const rows = await ProjectModel.find({ published: true }).sort({
      featured: -1,
      updatedAt: -1,
    });
    return { projects: rows.map(toPublicProjectCard) };
  } catch (error) {
    console.error(error);
    return { projects: [] as PublicProjectCard[] };
  }
});

export const getProjectDetailData = createServerFn({ method: "GET" })
  .validator(slugInput)
  .handler(async ({ data }) => {
    try {
      if (!data.slug) return null;
      await connectMongo();
      const doc = await ProjectModel.findOne({ slug: data.slug, published: true });
      if (!doc) return null;
      const [relatedDocs, testimonial] = await Promise.all([
        ProjectModel.find({ _id: { $ne: doc._id }, published: true, industry: doc.industry })
          .sort({ updatedAt: -1 })
          .limit(3),
        TestimonialModel.findOne({ projectId: doc._id, published: true }).sort({
          featured: -1,
          updatedAt: -1,
        }),
      ]);
      return {
        project: toPublicProjectDetail(
          doc,
          testimonial ? (testimonialRecord(testimonial) as TestimonialRecord) : undefined,
        ),
        related: relatedDocs.map(toPublicProjectCard),
      };
    } catch (error) {
      console.error(error);
      return null;
    }
  });

function toHomepageTestimonial(record: TestimonialRecord): HomepageTestimonial {
  return {
    name: record.clientName,
    role: record.clientRole,
    company: record.company,
    country: record.country,
    rating: record.rating ?? 5,
    initials: record.initials,
    service: record.featured ? "Featured" : "Client story",
    quote: record.review,
  };
}

function toPublicTrustedBrand(record: TrustedBrandRecord): PublicTrustedBrand {
  return {
    id: record.id,
    name: record.name,
    logoUrl: record.logoUrl,
    websiteUrl: record.websiteUrl,
    altText: record.altText,
    active: record.active,
    displayOrder: record.displayOrder,
    openInNewTab: record.openInNewTab,
    logoWidth: record.logoMedia?.width,
    logoHeight: record.logoMedia?.height,
  };
}

function toBlogCardPost(post: BlogPostRecord): BlogCardPost {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category?.name ?? "Blog",
    author: {
      name: post.author?.name ?? "Growavro",
      role: post.author?.jobTitle,
      initials: post.author?.initials ?? "G",
    },
    publishedAt: post.publishedAt ?? post.updatedAt,
    readingTime: `${post.readingTime} min read`,
    coverImage: post.featuredImage?.url,
    coverImageWidth: post.featuredImage?.width,
    coverImageHeight: post.featuredImage?.height,
  };
}

function toPublicProjectCard(project: ProjectDocument): PublicProjectCard {
  return {
    slug: project.slug,
    title: project.title,
    client: project.clientCompany || project.clientName,
    country: project.clientCountry || "",
    industry: project.industry || "Case Study",
    services: project.services ?? [],
    technologies: project.technologies ?? [],
    result: project.results?.[0]?.value
      ? `${project.results[0].value} ${project.results[0].label}`
      : project.summary || "Published case study",
    cover: "from-emerald-500/30 to-teal-500/20",
  };
}

function toPublicProjectDetail(
  project: ProjectDocument,
  testimonial?: TestimonialRecord,
): PublicProjectDetail {
  return {
    ...toPublicProjectCard(project),
    challenge:
      project.challenge || project.summary || "The client needed a measurable digital improvement.",
    solution:
      project.solution ||
      project.description ||
      "Growavro delivered a focused, production-ready solution.",
    features: project.features?.length ? project.features : (project.services ?? []),
    stats: project.results?.length
      ? project.results
      : [{ label: "Progress", value: `${project.progress}%` }],
    timeline: [
      { phase: "Start", date: project.startDate?.toISOString?.().slice(0, 10) ?? "Planned" },
      {
        phase: project.status,
        date: project.expectedDeliveryDate?.toISOString?.().slice(0, 10) ?? "In progress",
      },
    ],
    testimonial,
  };
}
