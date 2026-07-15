import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi } from "@/server/http/response";
import {
  getClientInvoice,
  printableClientInvoiceHtml,
} from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";

export const Route = createFileRoute("/api/client/invoices/$invoiceId/print")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          if (!isValidObjectId(params.invoiceId))
            throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          const result = await getClientInvoice(session, params.invoiceId, request);
          return new Response(printableClientInvoiceHtml(result.invoice), {
            headers: { "content-type": "text/html; charset=utf-8" },
          });
        }),
    },
  },
});
