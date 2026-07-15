import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { convertQuoteRequestToClient } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/quote-requests/$quoteId/convert-client")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.quoteId))
            throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
          await connectMongo();
          const result = await convertQuoteRequestToClient(params.quoteId, session.safeUser.id);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "quote_request.convert_to_client",
            entityType: "QuoteRequest",
            entityId: params.quoteId,
            metadata: { leadId: result.lead.id, clientId: result.client.id },
          });
          return jsonSuccess(result);
        }),
    },
  },
});
