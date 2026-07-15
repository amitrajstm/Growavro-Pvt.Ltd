import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { bulkTrustedBrands } from "@/server/services/phase-2d.service";
import { requireAdminOnly } from "@/server/services/session.service";

const bulkSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1),
  active: z.boolean().optional(),
  delete: z.boolean().optional(),
});

export const Route = createFileRoute("/api/admin/trusted-brands/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdminOnly(request);
          await connectMongo();
          return jsonSuccess(await bulkTrustedBrands(bulkSchema.parse(await readJson(request))));
        }),
    },
  },
});
