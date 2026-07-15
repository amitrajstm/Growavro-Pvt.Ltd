import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getSeoSettings, updateSeoSettings } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { seoSettingsSchema } from "@/server/validation/phase-2d";

export const Route = createFileRoute("/api/admin/seo-settings")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await getSeoSettings());
        }),
      PATCH: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = seoSettingsSchema.parse(await readJson(request));
          return jsonSuccess(await updateSeoSettings(input, session.safeUser.id));
        }),
    },
  },
});
