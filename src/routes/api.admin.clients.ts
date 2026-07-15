import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { createClient, listClients } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { clientInputSchema } from "@/server/validation/phase-2b";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/clients")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listClients(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = clientInputSchema.parse(await readJson(request));
          return jsonSuccess(await createClient(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
