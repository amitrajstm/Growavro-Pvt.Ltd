import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { deleteLead, getLead, updateLead } from "@/server/services/phase-2b.service";
import { requireAdmin, requirePermission } from "@/server/services/session.service";
import { leadPatchSchema } from "@/server/validation/phase-2b";

function assertLeadId(leadId: string) {
  if (!isValidObjectId(leadId)) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
}

export const Route = createFileRoute("/api/admin/leads/$leadId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertLeadId(params.leadId);
          await connectMongo();
          return jsonSuccess(await getLead(params.leadId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertLeadId(params.leadId);
          await connectMongo();
          const input = leadPatchSchema.parse(await readJson(request));
          if (input.assignedTo) {
            await requirePermission(session, "leads", "assign");
          }
          return jsonSuccess(await updateLead(params.leadId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertLeadId(params.leadId);
          await connectMongo();
          await deleteLead(params.leadId);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "lead.delete",
            entityType: "Lead",
            entityId: params.leadId,
          });
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
