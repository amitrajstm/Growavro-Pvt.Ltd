import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { mergeBlogTags } from "@/server/services/content.service";
import { tagMergeSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/blog/tags/merge")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          await connectMongo();
          const input = tagMergeSchema.parse(await readJson(request));
          await mergeBlogTags(input.sourceTagIds, input.targetTagId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
