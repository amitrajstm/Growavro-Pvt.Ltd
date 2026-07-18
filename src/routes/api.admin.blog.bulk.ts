import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdminOrEmployee, requirePermission } from "@/server/services/session.service";
import { bulkBlogPosts } from "@/server/services/content.service";
import { bulkActionSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          await connectMongo();
          const input = bulkActionSchema.parse(await readJson(request));
          if (input.delete) {
            await requirePermission(session, "blog", "delete");
          } else if (input.patch?.status === "published") {
            await requirePermission(session, "blog", "publish");
          } else if (input.patch) {
            await requirePermission(session, "blog", "edit");
          }
          await bulkBlogPosts(input.ids, input.patch, input.delete, session.safeUser.id);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
