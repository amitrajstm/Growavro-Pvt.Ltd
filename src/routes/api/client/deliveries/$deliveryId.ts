import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getClientDelivery } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/client/deliveries/$deliveryId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          if (!isValidObjectId(params.deliveryId))
            throw new ApiError(404, "NOT_FOUND", "Delivery not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          return jsonSuccess(await getClientDelivery(session, params.deliveryId));
        }),
    },
  },
});
