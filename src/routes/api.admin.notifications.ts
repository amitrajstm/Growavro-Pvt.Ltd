import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { listAdminNotifications } from "@/server/services/phase-2d.service";
import { requireAdminOrEmployee } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/notifications")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await requireAdminOrEmployee(request);
          await connectMongo();
          const url = new URL(request.url);
          return jsonSuccess(
            await listAdminNotifications(session, {
              page: Number(url.searchParams.get("page") ?? 1),
              pageSize: Number(url.searchParams.get("pageSize") ?? 10),
              status: url.searchParams.get("status") ?? undefined,
            }),
          );
        }),
    },
  },
});
