import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { convertContactMessageToLead } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/contact-messages/$messageId/convert")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.messageId))
            throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
          await connectMongo();
          const result = await convertContactMessageToLead(params.messageId);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "contact_message.convert_to_lead",
            entityType: "ContactSubmission",
            entityId: params.messageId,
            metadata: { leadId: result.lead.id },
          });
          return jsonSuccess(result);
        }),
    },
  },
});
