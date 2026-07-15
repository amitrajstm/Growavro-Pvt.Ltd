import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { requestAccountDeletion } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { accountDeletionRequestSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/security/account-deletion")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          assertRateLimit(`account-deletion:${session.safeUser.id}:${getClientIp(request)}`, {
            windowMs: 60 * 60 * 1000,
            max: 3,
            message: "Too many account deletion requests. Please wait and try again.",
          });
          const input = accountDeletionRequestSchema.parse(await readJson(request));
          return jsonSuccess(await requestAccountDeletion(session, input, request));
        }),
    },
  },
});
