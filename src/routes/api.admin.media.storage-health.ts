import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { storageHealth } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/media/storage-health")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          return jsonSuccess(storageHealth());
        }),
    },
  },
});
