import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { createTeamMember, listTeamMembers } from "@/server/services/content.service";
import { teamMemberInputSchema } from "@/server/validation/content";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 100),
    search: url.searchParams.get("search") ?? undefined,
    active: url.searchParams.has("active") ? url.searchParams.get("active") === "true" : undefined,
    featured: url.searchParams.has("featured")
      ? url.searchParams.get("featured") === "true"
      : undefined,
    category: url.searchParams.get("department") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/team")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listTeamMembers(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = teamMemberInputSchema.parse(await readJson(request));
          return jsonSuccess(await createTeamMember(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
