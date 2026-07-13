import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { listDeliveries } from "@/server/services/admin-records.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/deliveries")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listDeliveries());
        }),
    },
  },
});
