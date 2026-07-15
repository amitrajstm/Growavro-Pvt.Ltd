import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteBlogAuthor, updateBlogAuthor } from "@/server/services/content.service";
import { authorDeleteSchema, blogAuthorInputSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/authors/$authorId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.authorId))
            throw new ApiError(404, "NOT_FOUND", "Blog author not found.");
          await connectMongo();
          const input = blogAuthorInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(await updateBlogAuthor(params.authorId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.authorId))
            throw new ApiError(404, "NOT_FOUND", "Blog author not found.");
          await connectMongo();
          const input = authorDeleteSchema.partial().parse(await readJson(request));
          await deleteBlogAuthor(params.authorId, input.reassignToAuthorId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
