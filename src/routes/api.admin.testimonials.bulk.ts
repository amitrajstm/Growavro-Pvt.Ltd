import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { bulkTestimonials } from "@/server/services/content.service";
import { bulkActionSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/testimonials/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          await connectMongo();
          const input = bulkActionSchema.parse(await readJson(request));
          await bulkTestimonials(input.ids, input.patch, input.delete);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
