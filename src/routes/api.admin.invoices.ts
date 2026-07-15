import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { createInvoice, listInvoices } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { invoiceInputSchema } from "@/server/validation/phase-2d";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/invoices")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listInvoices(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = invoiceInputSchema.parse(await readJson(request));
          return jsonSuccess(await createInvoice(input, session.safeUser.id, request), {
            status: 201,
          });
        }),
    },
  },
});
