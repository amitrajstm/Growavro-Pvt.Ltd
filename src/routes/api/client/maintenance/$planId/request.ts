import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requestMaintenanceChange } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { maintenanceRequestSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/maintenance/$planId/request")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          if (!isValidObjectId(params.planId))
            throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          const input = maintenanceRequestSchema.parse(await readJson(request));
          return jsonSuccess(await requestMaintenanceChange(session, params.planId, input), {
            status: 201,
          });
        }),
    },
  },
});
