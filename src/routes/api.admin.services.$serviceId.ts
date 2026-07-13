import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteService, getService, updateService } from "@/server/services/admin-records.service";
import { serviceInputSchema } from "@/server/validation/admin-records";

export const Route = createFileRoute("/api/admin/services/$serviceId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.serviceId))
            throw new ApiError(404, "NOT_FOUND", "Service not found.");
          await connectMongo();
          return jsonSuccess(await getService(params.serviceId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.serviceId))
            throw new ApiError(404, "NOT_FOUND", "Service not found.");
          await connectMongo();
          const input = serviceInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(await updateService(params.serviceId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.serviceId))
            throw new ApiError(404, "NOT_FOUND", "Service not found.");
          await connectMongo();
          await deleteService(params.serviceId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
