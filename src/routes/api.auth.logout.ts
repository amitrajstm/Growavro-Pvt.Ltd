import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getAuthSession, revokeCurrentSession } from "@/server/services/session.service";
import { writeAuditLog } from "@/server/services/audit.service";

export const Route = createFileRoute("/api/auth/logout")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await getAuthSession(request);
          const cookie = await revokeCurrentSession(request);
          const response = jsonSuccess({ ok: true });
          response.headers.append("Set-Cookie", cookie);
          if (session) {
            await writeAuditLog(request, {
              userId: session.safeUser.id,
              action: "auth.logout",
              entityType: "user",
              entityId: session.safeUser.id,
            });
          }
          return response;
        }),
    },
  },
});
