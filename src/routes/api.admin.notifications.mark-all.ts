import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { markAllNotificationsRead } from "@/server/services/phase-2d.service";
import { requireAdminOrEmployee } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/notifications/mark-all")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          await connectMongo();
          return jsonSuccess(await markAllNotificationsRead(session));
        }),
    },
  },
});
