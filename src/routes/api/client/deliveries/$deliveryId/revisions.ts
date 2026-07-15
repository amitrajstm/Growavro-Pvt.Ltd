import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requestDeliveryRevision } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { revisionRequestSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/deliveries/$deliveryId/revisions")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          if (!isValidObjectId(params.deliveryId))
            throw new ApiError(404, "NOT_FOUND", "Delivery not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          const input = revisionRequestSchema.parse(await readJson(request));
          return jsonSuccess(
            await requestDeliveryRevision(session, params.deliveryId, input, request),
            {
              status: 201,
            },
          );
        }),
    },
  },
});
