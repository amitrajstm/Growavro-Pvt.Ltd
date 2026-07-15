import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getClient, updateClient } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { clientPatchSchema } from "@/server/validation/phase-2b";

export const Route = createFileRoute("/api/admin/clients/$clientId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.clientId))
            throw new ApiError(404, "NOT_FOUND", "Client not found.");
          await connectMongo();
          return jsonSuccess(await getClient(params.clientId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.clientId))
            throw new ApiError(404, "NOT_FOUND", "Client not found.");
          await connectMongo();
          const input = clientPatchSchema.parse(await readJson(request));
          return jsonSuccess(await updateClient(params.clientId, input, session.safeUser.id));
        }),
    },
  },
});
