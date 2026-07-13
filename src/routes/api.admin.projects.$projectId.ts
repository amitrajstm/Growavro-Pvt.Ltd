import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteProject, getProject, updateProject } from "@/server/services/admin-records.service";
import { projectInputSchema } from "@/server/validation/admin-records";

export const Route = createFileRoute("/api/admin/projects/$projectId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Project not found.");
          await connectMongo();
          return jsonSuccess(await getProject(params.projectId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Project not found.");
          await connectMongo();
          const input = projectInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(await updateProject(params.projectId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Project not found.");
          await connectMongo();
          await deleteProject(params.projectId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
