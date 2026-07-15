import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getMaintenancePlan, updateMaintenancePlan } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { maintenancePlanPatchSchema } from "@/server/validation/phase-2d";

function assertPlanId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
}

export const Route = createFileRoute("/api/admin/maintenance-plans/$planId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertPlanId(params.planId);
          await connectMongo();
          return jsonSuccess(await getMaintenancePlan(params.planId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertPlanId(params.planId);
          await connectMongo();
          const input = maintenancePlanPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateMaintenancePlan(params.planId, input, session.safeUser.id, request),
          );
        }),
    },
  },
});
