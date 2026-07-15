import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { convertLeadToClient } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/leads/$leadId/convert")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.leadId))
            throw new ApiError(404, "NOT_FOUND", "Lead not found.");
          await connectMongo();
          const result = await convertLeadToClient(params.leadId, session.safeUser.id);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "lead.convert_to_client",
            entityType: "Lead",
            entityId: params.leadId,
            metadata: { clientId: result.client.id },
          });
          return jsonSuccess(result);
        }),
    },
  },
});
