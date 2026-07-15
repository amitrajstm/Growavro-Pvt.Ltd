import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getClientProject } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/client/projects/$projectId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Project not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          return jsonSuccess(await getClientProject(session, params.projectId));
        }),
    },
  },
});
