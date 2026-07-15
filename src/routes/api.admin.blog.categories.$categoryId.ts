import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteBlogCategory, updateBlogCategory } from "@/server/services/content.service";
import { blogCategoryInputSchema, categoryDeleteSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/categories/$categoryId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.categoryId))
            throw new ApiError(404, "NOT_FOUND", "Blog category not found.");
          await connectMongo();
          const input = blogCategoryInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(
            await updateBlogCategory(params.categoryId, input, session.safeUser.id),
          );
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.categoryId))
            throw new ApiError(404, "NOT_FOUND", "Blog category not found.");
          await connectMongo();
          const input = categoryDeleteSchema.partial().parse(await readJson(request));
          await deleteBlogCategory(params.categoryId, input.reassignToCategoryId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
