import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { revokeOtherClientSessions } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { revokeSessionsSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/security/sessions")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          revokeSessionsSchema.parse(await readJson(request));
          return jsonSuccess(await revokeOtherClientSessions(session));
        }),
    },
  },
});
