import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi } from "@/server/http/response";
import { getInvoice, printableInvoiceHtml } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";

export const Route = createFileRoute("/api/admin/invoices/$invoiceId/print")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          if (!isValidObjectId(params.invoiceId)) {
            throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
          }
          await connectMongo();
          const invoice = await getInvoice(params.invoiceId);
          return new Response(printableInvoiceHtml(invoice), {
            headers: { "content-type": "text/html; charset=utf-8" },
          });
        }),
    },
  },
});
