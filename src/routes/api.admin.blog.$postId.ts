import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin, requirePermission } from "@/server/services/session.service";
import { deleteBlogPost, getBlogPost, updateBlogPost } from "@/server/services/content.service";
import { blogPostPatchSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/$postId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.postId))
            throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
          await connectMongo();
          return jsonSuccess(await getBlogPost(params.postId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.postId))
            throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
          await connectMongo();
          const input = blogPostPatchSchema.parse(await readJson(request));
          if (input.status === "published") {
            await requirePermission(session, "blog", "publish");
          }
          return jsonSuccess(await updateBlogPost(params.postId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.postId))
            throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
          await connectMongo();
          await deleteBlogPost(params.postId, session.safeUser.id);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
