import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  getEmployeeAccess,
  removeEmployeeAccess,
  updateEmployeeAccess,
} from "@/server/services/phase-2d.service";
import { requireAdminOnly } from "@/server/services/session.service";
import { employeeAccessPatchSchema } from "@/server/validation/phase-2d";

function assertEmployeeId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Employee access not found.");
}

export const Route = createFileRoute("/api/admin/employees/$employeeId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdminOnly(request);
          assertEmployeeId(params.employeeId);
          await connectMongo();
          return jsonSuccess(await getEmployeeAccess(params.employeeId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOnly(request);
          assertEmployeeId(params.employeeId);
          await connectMongo();
          const input = employeeAccessPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateEmployeeAccess(params.employeeId, input, session.safeUser.id, request),
          );
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOnly(request);
          assertEmployeeId(params.employeeId);
          await connectMongo();
          return jsonSuccess(
            await removeEmployeeAccess(params.employeeId, session.safeUser.id, request),
          );
        }),
    },
  },
});
