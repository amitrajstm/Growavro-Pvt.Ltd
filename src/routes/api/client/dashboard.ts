import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getClientDashboard } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/client/dashboard")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await requireClientSession(request);
          return jsonSuccess(await getClientDashboard(session), {
            headers: { "Cache-Control": "no-store" },
          });
        }),
    },
  },
});
