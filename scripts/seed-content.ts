import mongoose from "mongoose";
import { posts, blogCategories } from "../src/data/blog";
import { testimonials } from "../src/data/testimonials";
import { team } from "../src/data/misc";
import { connectMongo } from "../src/server/db/mongodb";
import { BlogAuthorModel } from "../src/server/models/BlogAuthor";
import { BlogCategoryModel } from "../src/server/models/BlogCategory";
import { BlogPostModel } from "../src/server/models/BlogPost";
import { BlogTagModel } from "../src/server/models/BlogTag";
import { TeamMemberModel } from "../src/server/models/TeamMember";
import { TestimonialModel } from "../src/server/models/Testimonial";
import {
  countContentWords,
  readingTimeFromWords,
  toSlug,
} from "../src/server/services/content-sanitizer";

const scope = process.argv[2] ?? "content";

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to seed Phase 2C content in production.");
}

await connectMongo();

async function seedBlog() {
  const categoryDocs = new Map<string, mongoose.Types.ObjectId>();
  for (const name of blogCategories) {
    const slug = toSlug(name);
    const doc = await BlogCategoryModel.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          name,
          normalizedName: name.toLowerCase(),
          slug,
          description: `${name} articles from Growavro.`,
          published: true,
          displayOrder: blogCategories.indexOf(name),
          seedSource: "src/data/blog.ts",
        },
      },
      { upsert: true, new: true },
    );
    categoryDocs.set(name, doc._id);
  }

  const authorDocs = new Map<string, mongoose.Types.ObjectId>();
  for (const post of posts) {
    const slug = toSlug(post.author.name);
    const doc = await BlogAuthorModel.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          name: post.author.name,
          slug,
          jobTitle: post.author.role,
          shortBio: `${post.author.name} writes practical Growavro field notes on ${post.category}.`,
          fullBio: "",
          expertise: [post.category],
          active: true,
          featured: post.featured ?? false,
          seedSource: "src/data/blog.ts",
        },
      },
      { upsert: true, new: true },
    );
    authorDocs.set(post.author.name, doc._id);
  }

  const tagDocs = new Map<string, mongoose.Types.ObjectId>();
  for (const tag of new Set(posts.flatMap((post) => post.tags))) {
    const slug = toSlug(tag);
    const doc = await BlogTagModel.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          name: tag,
          normalizedName: tag.toLowerCase(),
          slug,
          description: "",
          seedSource: "src/data/blog.ts",
        },
      },
      { upsert: true, new: true },
    );
    tagDocs.set(tag, doc._id);
  }

  for (const post of posts) {
    const content = post.content.map((section) => ({
      id: `seed-${post.slug}-${toSlug(section.heading ?? section.body).slice(0, 32)}`,
      type: section.heading ? "h2" : "paragraph",
      text: section.heading ? section.heading : section.body,
    }));
    content.push(
      ...post.content.map((section) => ({
        id: `seed-${post.slug}-${toSlug(section.body).slice(0, 32)}-body`,
        type: "paragraph",
        text: section.body,
      })),
    );
    const words = countContentWords(content);
    await BlogPostModel.updateOne(
      { slug: post.slug },
      {
        $setOnInsert: {
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          content,
          authorId: authorDocs.get(post.author.name),
          categoryId: categoryDocs.get(post.category),
          tagIds: post.tags.map((tag) => tagDocs.get(tag)).filter(Boolean),
          status: "published",
          featured: post.featured ?? false,
          indexable: true,
          publishedAt: new Date(post.publishedAt),
          readingTime: readingTimeFromWords(words),
          keyTakeaways: post.content
            .map((section) => section.heading)
            .filter(Boolean)
            .slice(0, 4),
          faqs: post.faqs ?? [],
          relatedPostIds: [],
          seo: { title: post.title, description: post.excerpt },
          seedSource: "src/data/blog.ts",
        },
      },
      { upsert: true },
    );
  }
  console.log(`Seeded ${posts.length} blog posts without overwriting existing records.`);
}

async function seedTestimonials() {
  for (const item of testimonials) {
    await TestimonialModel.updateOne(
      { clientName: item.name, company: item.company },
      {
        $setOnInsert: {
          clientName: item.name,
          clientRole: item.role,
          company: item.company,
          country: item.country,
          review: item.quote,
          rating: item.rating,
          featured: false,
          published: false,
          displayOrder: testimonials.indexOf(item),
          seedSource: "src/data/testimonials.ts",
        },
      },
      { upsert: true },
    );
  }
  console.log(`Seeded ${testimonials.length} testimonials as unpublished development records.`);
}

async function seedTeam() {
  for (const member of team) {
    await TeamMemberModel.updateOne(
      { slug: toSlug(member.name) },
      {
        $setOnInsert: {
          name: member.name,
          slug: toSlug(member.name),
          role: member.role,
          department: member.country,
          shortBio: `${member.role} at Growavro.`,
          fullBio: "",
          skills: [],
          active: true,
          featured: true,
          displayOrder: team.indexOf(member),
          seedSource: "src/data/misc.ts",
        },
      },
      { upsert: true },
    );
  }
  console.log(`Seeded ${team.length} team members without overwriting existing records.`);
}

if (scope === "blog" || scope === "content") await seedBlog();
if (scope === "testimonials" || scope === "content") await seedTestimonials();
if (scope === "team" || scope === "content") await seedTeam();

await mongoose.disconnect();
