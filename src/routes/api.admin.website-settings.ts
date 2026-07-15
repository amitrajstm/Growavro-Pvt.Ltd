import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getWebsiteSettings, updateWebsiteSettings } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { websiteSettingsSchema } from "@/server/validation/phase-2d";

export const Route = createFileRoute("/api/admin/website-settings")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await getWebsiteSettings());
        }),
      PATCH: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = websiteSettingsSchema.parse(await readJson(request));
          return jsonSuccess(await updateWebsiteSettings(input, session.safeUser.id));
        }),
    },
  },
});
