import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { createProject, listProjects } from "@/server/services/admin-records.service";
import { projectInputSchema } from "@/server/validation/admin-records";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    published: url.searchParams.has("published")
      ? url.searchParams.get("published") === "true"
      : undefined,
  };
}

export const Route = createFileRoute("/api/admin/projects")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listProjects(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = projectInputSchema.parse(await readJson(request));
          return jsonSuccess(await createProject(input, session.safeUser.id), { status: 201 });
        }),
    },
  },
});
