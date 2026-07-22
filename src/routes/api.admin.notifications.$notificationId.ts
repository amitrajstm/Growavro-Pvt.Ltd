import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { deleteNotification, markNotificationRead } from "@/server/services/phase-2d.service";
import { requireAdminOrEmployee } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/notifications/$notificationId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          if (!isValidObjectId(params.notificationId)) {
            throw new ApiError(404, "NOT_FOUND", "Notification not found.");
          }
          await connectMongo();
          return jsonSuccess(await markNotificationRead(session, params.notificationId));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          if (!isValidObjectId(params.notificationId)) {
            throw new ApiError(404, "NOT_FOUND", "Notification not found.");
          }
          await connectMongo();
          await deleteNotification(session, params.notificationId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
