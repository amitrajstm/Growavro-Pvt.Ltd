import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getClientProfile, updateClientProfile } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { clientProfileSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/profile")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await requireClientSession(request);
          return jsonSuccess(await getClientProfile(session));
        }),
      PATCH: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          const input = clientProfileSchema.parse(await readJson(request));
          return jsonSuccess(await updateClientProfile(session, input));
        }),
    },
  },
});
