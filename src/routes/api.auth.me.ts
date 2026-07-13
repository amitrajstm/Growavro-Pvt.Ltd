import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getAuthSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/auth/me")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await getAuthSession(request);
          return jsonSuccess(
            { user: session?.safeUser ?? null },
            { headers: { "Cache-Control": "no-store" } },
          );
        }),
    },
  },
});
