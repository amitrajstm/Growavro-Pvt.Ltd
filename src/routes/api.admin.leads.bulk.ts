import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { bulkLeads } from "@/server/services/phase-2b.service";
import { requireAdminOrEmployee, requirePermission } from "@/server/services/session.service";
import { leadBulkSchema } from "@/server/validation/phase-2b";

export const Route = createFileRoute("/api/admin/leads/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          await connectMongo();
          const input = leadBulkSchema.parse(await readJson(request));
          if (input.delete) {
            await requirePermission(session, "leads", "delete");
          } else if (input.patch?.assignedTo) {
            await requirePermission(session, "leads", "assign");
          } else if (input.patch) {
            await requirePermission(session, "leads", "edit");
          }
          await bulkLeads(input.ids, input.patch, input.delete);
          if (input.delete) {
            await writeAuditLog(request, {
              userId: session.safeUser.id,
              action: "lead.bulk_delete",
              entityType: "Lead",
              metadata: { count: input.ids.length },
            });
          }
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
