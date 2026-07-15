import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { listAdminUsers } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    role: url.searchParams.get("role") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    provider: url.searchParams.get("provider") ?? undefined,
    verified: url.searchParams.has("verified")
      ? url.searchParams.get("verified") === "true"
      : undefined,
  };
}

export const Route = createFileRoute("/api/admin/users")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listAdminUsers(listOptions(request)));
        }),
    },
  },
});
