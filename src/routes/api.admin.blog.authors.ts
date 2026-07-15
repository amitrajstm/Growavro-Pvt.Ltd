import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { createBlogAuthor, listBlogAuthors } from "@/server/services/content.service";
import { blogAuthorInputSchema } from "@/server/validation/content";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 100),
    search: url.searchParams.get("search") ?? undefined,
    active: url.searchParams.has("active") ? url.searchParams.get("active") === "true" : undefined,
  };
}

export const Route = createFileRoute("/api/admin/blog/authors")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listBlogAuthors(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = blogAuthorInputSchema.parse(await readJson(request));
          return jsonSuccess(await createBlogAuthor(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
