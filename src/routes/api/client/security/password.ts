import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { changeClientPassword } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { changePasswordSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/security/password")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          const input = changePasswordSchema.parse(await readJson(request));
          return jsonSuccess(await changeClientPassword(session, input, request));
        }),
    },
  },
});
