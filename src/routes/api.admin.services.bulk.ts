import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { z } from "zod";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { bulkServices } from "@/server/services/admin-records.service";
import { requireAdmin } from "@/server/services/session.service";
import { serviceInputSchema } from "@/server/validation/admin-records";

const bulkSchema = z.object({
  ids: z.array(z.string()).min(1),
  patch: serviceInputSchema.partial().optional(),
  delete: z.boolean().optional(),
});

export const Route = createFileRoute("/api/admin/services/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          await connectMongo();
          const input = bulkSchema.parse(await readJson(request));
          await bulkServices(input.ids, input.patch, input.delete);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
