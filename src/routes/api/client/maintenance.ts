import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { listClientMaintenancePlans } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 25),
    status: url.searchParams.get("status") ?? undefined,
  };
}

export const Route = createFileRoute("/api/client/maintenance")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await requireClientSession(request);
          return jsonSuccess(await listClientMaintenancePlans(session, listOptions(request)));
        }),
    },
  },
});
