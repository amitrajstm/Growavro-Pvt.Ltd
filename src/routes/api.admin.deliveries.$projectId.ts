import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getDelivery, updateDelivery } from "@/server/services/admin-records.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/deliveries/$projectId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Delivery not found.");
          await connectMongo();
          return jsonSuccess(await getDelivery(params.projectId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.projectId))
            throw new ApiError(404, "NOT_FOUND", "Delivery not found.");
          await connectMongo();
          const input = (await readJson(request)) as Record<string, unknown>;
          return jsonSuccess(await updateDelivery(params.projectId, input, session.safeUser.id));
        }),
    },
  },
});
