import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteBlogTag, updateBlogTag } from "@/server/services/content.service";
import { blogTagInputSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/tags/$tagId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.tagId))
            throw new ApiError(404, "NOT_FOUND", "Blog tag not found.");
          await connectMongo();
          const input = blogTagInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(await updateBlogTag(params.tagId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.tagId))
            throw new ApiError(404, "NOT_FOUND", "Blog tag not found.");
          await connectMongo();
          await deleteBlogTag(params.tagId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
