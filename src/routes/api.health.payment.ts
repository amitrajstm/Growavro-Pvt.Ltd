import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertOperationalAccess } from "@/server/security/operational-access";
import { detailedHealth } from "@/server/services/client-portal.service";

export const Route = createFileRoute("/api/health/payment")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await assertOperationalAccess(request);
          return jsonSuccess(await detailedHealth("payment"));
        }),
    },
  },
});
