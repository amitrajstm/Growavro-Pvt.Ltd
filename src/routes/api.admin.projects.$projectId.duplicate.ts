import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { duplicateProject } from "@/server/services/admin-records.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/projects/$projectId/duplicate")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Project not found.");
          await connectMongo();
          return jsonSuccess(await duplicateProject(params.projectId, session.safeUser.id), {
            status: 201,
          });
        }),
    },
  },
});
