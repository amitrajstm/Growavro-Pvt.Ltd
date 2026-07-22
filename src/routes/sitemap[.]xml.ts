import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { services } from "@/data/services";
import { sitemapHeaders } from "@/lib/http-cache";
import { connectMongo } from "@/server/db/mongodb";
import { BlogPostModel } from "@/server/models/BlogPost";
import { ProjectModel } from "@/server/models/Project";

// Match the SEO helper: derive absolute URLs from VITE_SITE_URL when set,
// otherwise emit relative paths. Server routes run inside the same import
// graph so `import.meta.env` resolves the same way.
const RAW = (import.meta.env.VITE_SITE_URL ?? "").trim();
const BASE_URL = RAW.replace(/\/+$/, "");

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const today = new Date().toISOString().slice(0, 10);
        let dynamicEntries: SitemapEntry[] = [];
        try {
          await connectMongo();
          const [projects, posts] = await Promise.all([
            ProjectModel.find({ published: true }).select("slug updatedAt"),
            BlogPostModel.find({
              status: "published",
              indexable: true,
              publishedAt: { $lte: new Date() },
            }).select("slug publishedAt updatedAt"),
          ]);
          dynamicEntries = [
            ...projects.map<SitemapEntry>((p) => ({
              path: `/projects/${p.slug}`,
              changefreq: "monthly",
              priority: "0.6",
              lastmod: p.updatedAt?.toISOString?.().slice(0, 10) ?? today,
            })),
            ...posts.map<SitemapEntry>((post) => ({
              path: `/blog/${post.slug}`,
              changefreq: "monthly",
              priority: "0.6",
              lastmod:
                post.updatedAt?.toISOString?.().slice(0, 10) ??
                post.publishedAt?.toISOString?.().slice(0, 10) ??
                today,
            })),
          ];
        } catch (error) {
          console.error(error);
        }

        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0", lastmod: today },
          { path: "/services", changefreq: "weekly", priority: "0.9", lastmod: today },
          { path: "/solutions", changefreq: "monthly", priority: "0.8", lastmod: today },
          { path: "/projects", changefreq: "weekly", priority: "0.8", lastmod: today },
          { path: "/industries", changefreq: "monthly", priority: "0.7", lastmod: today },
          { path: "/about", changefreq: "monthly", priority: "0.6", lastmod: today },
          { path: "/blog", changefreq: "weekly", priority: "0.8", lastmod: today },
          { path: "/contact", changefreq: "monthly", priority: "0.7", lastmod: today },
          { path: "/get-quote", changefreq: "monthly", priority: "0.7", lastmod: today },
          { path: "/privacy-policy", changefreq: "yearly", priority: "0.3" },
          { path: "/terms-and-conditions", changefreq: "yearly", priority: "0.3" },
          { path: "/cookie-policy", changefreq: "yearly", priority: "0.3" },

          // Dynamic — one entry per valid slug. Mirrors the route loader
          // (getService/getProject/getPost) which is the single source of truth.
          ...services.map<SitemapEntry>((s) => ({
            path: `/services/${s.slug}`,
            changefreq: "monthly",
            priority: "0.7",
            lastmod: today,
          })),
          ...dynamicEntries,
        ];

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            ...sitemapHeaders(),
          },
        });
      },
    },
  },
});
