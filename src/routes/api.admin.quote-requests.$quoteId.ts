import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import {
  deleteQuoteRequest,
  getQuoteRequest,
  updateQuoteRequest,
} from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { quoteRequestPatchSchema } from "@/server/validation/phase-2b";

function assertQuoteId(quoteId: string) {
  if (!isValidObjectId(quoteId)) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
}

export const Route = createFileRoute("/api/admin/quote-requests/$quoteId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertQuoteId(params.quoteId);
          await connectMongo();
          return jsonSuccess(await getQuoteRequest(params.quoteId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertQuoteId(params.quoteId);
          await connectMongo();
          const input = quoteRequestPatchSchema.parse(await readJson(request));
          return jsonSuccess(await updateQuoteRequest(params.quoteId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertQuoteId(params.quoteId);
          await connectMongo();
          await deleteQuoteRequest(params.quoteId);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "quote_request.delete",
            entityType: "QuoteRequest",
            entityId: params.quoteId,
          });
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
