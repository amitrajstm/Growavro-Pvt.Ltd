import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { createTestimonial, listTestimonials } from "@/server/services/content.service";
import { testimonialInputSchema } from "@/server/validation/content";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 100),
    search: url.searchParams.get("search") ?? undefined,
    published: url.searchParams.has("published")
      ? url.searchParams.get("published") === "true"
      : undefined,
    featured: url.searchParams.has("featured")
      ? url.searchParams.get("featured") === "true"
      : undefined,
    category: url.searchParams.get("serviceId") ?? undefined,
    author: url.searchParams.get("projectId") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/testimonials")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listTestimonials(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = testimonialInputSchema.parse(await readJson(request));
          return jsonSuccess(await createTestimonial(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
