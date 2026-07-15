import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { requireAdmin } from "@/server/services/session.service";
import { getContentDashboardStats } from "@/server/services/content.service";

export const Route = createFileRoute("/api/admin/content-dashboard")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await getContentDashboardStats());
        }),
    },
  },
});
