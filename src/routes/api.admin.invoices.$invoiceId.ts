import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getInvoice, updateInvoice } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { invoicePatchSchema } from "@/server/validation/phase-2d";

function assertInvoiceId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
}

export const Route = createFileRoute("/api/admin/invoices/$invoiceId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertInvoiceId(params.invoiceId);
          await connectMongo();
          return jsonSuccess(await getInvoice(params.invoiceId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertInvoiceId(params.invoiceId);
          await connectMongo();
          const input = invoicePatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateInvoice(params.invoiceId, input, session.safeUser.id, request),
          );
        }),
    },
  },
});
