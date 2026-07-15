import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { duplicateBlogPost } from "@/server/services/content.service";

export const Route = createFileRoute("/api/admin/blog/$postId/duplicate")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.postId))
            throw new ApiError(404, "NOT_FOUND", "Blog post not found.");
          await connectMongo();
          return jsonSuccess(await duplicateBlogPost(params.postId, session.safeUser.id), {
            status: 201,
          });
        }),
    },
  },
});
