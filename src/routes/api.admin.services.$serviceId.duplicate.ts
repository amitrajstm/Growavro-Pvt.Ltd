import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { duplicateService } from "@/server/services/admin-records.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/services/$serviceId/duplicate")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.serviceId))
            throw new ApiError(404, "NOT_FOUND", "Service not found.");
          await connectMongo();
          return jsonSuccess(await duplicateService(params.serviceId, session.safeUser.id), {
            status: 201,
          });
        }),
    },
  },
});
