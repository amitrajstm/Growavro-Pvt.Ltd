import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { markClientNotificationRead } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/client/notifications/$notificationId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          if (!isValidObjectId(params.notificationId))
            throw new ApiError(404, "NOT_FOUND", "Notification not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          return jsonSuccess(await markClientNotificationRead(session, params.notificationId));
        }),
    },
  },
});
