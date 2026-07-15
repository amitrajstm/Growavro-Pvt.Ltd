import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getEmployeePreset } from "@/server/services/phase-2d.service";
import { requireAdminOnly } from "@/server/services/session.service";
import type { EmployeePreset } from "@/lib/employee-permissions";

const PRESETS = new Set(["sales", "content", "projects", "customers", "finance"]);

export const Route = createFileRoute("/api/admin/employees/presets/$preset")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdminOnly(request);
          if (!PRESETS.has(params.preset)) {
            throw new ApiError(404, "NOT_FOUND", "Employee preset not found.");
          }
          return jsonSuccess(getEmployeePreset(params.preset as EmployeePreset));
        }),
    },
  },
});
