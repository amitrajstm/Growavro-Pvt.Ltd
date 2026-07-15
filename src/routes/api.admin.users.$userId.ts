import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getAdminUser, updateAdminUser } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { userPatchSchema } from "@/server/validation/phase-2d";

function assertUserId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "User not found.");
}

export const Route = createFileRoute("/api/admin/users/$userId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertUserId(params.userId);
          await connectMongo();
          return jsonSuccess(await getAdminUser(params.userId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertUserId(params.userId);
          await connectMongo();
          const input = userPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateAdminUser(params.userId, input, session.safeUser.id, request),
          );
        }),
    },
  },
});
