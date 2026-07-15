import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { bulkNewsletterSubscribers } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { subscriberBulkSchema } from "@/server/validation/phase-2d";

export const Route = createFileRoute("/api/admin/newsletter/subscribers/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          await connectMongo();
          const input = subscriberBulkSchema.parse(await readJson(request));
          await bulkNewsletterSubscribers(input);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
