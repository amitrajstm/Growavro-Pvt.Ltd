import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { createLead, listLeads } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { leadInputSchema } from "@/server/validation/phase-2b";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    source: url.searchParams.get("source") ?? undefined,
    service: url.searchParams.get("service") ?? undefined,
    sort: url.searchParams.get("sort") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/leads")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listLeads(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = leadInputSchema.parse(await readJson(request));
          return jsonSuccess(await createLead(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
