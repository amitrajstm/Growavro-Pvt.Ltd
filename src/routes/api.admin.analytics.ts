import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getAnalyticsSummary } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/analytics")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          const url = new URL(request.url);
          return jsonSuccess(
            await getAnalyticsSummary({
              range: url.searchParams.get("range") ?? undefined,
              from: url.searchParams.get("from") ?? undefined,
              to: url.searchParams.get("to") ?? undefined,
            }),
          );
        }),
    },
  },
});
