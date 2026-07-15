import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { bulkDeleteMediaAssets } from "@/server/services/content.service";
import { bulkActionSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/media/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          await connectMongo();
          const input = bulkActionSchema.parse(await readJson(request));
          if (input.delete) await bulkDeleteMediaAssets(input.ids);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
