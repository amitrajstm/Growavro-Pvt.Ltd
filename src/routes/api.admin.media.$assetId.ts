import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteMediaAsset, updateMediaAsset } from "@/server/services/content.service";
import { mediaMetadataInputSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/media/$assetId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.assetId))
            throw new ApiError(404, "NOT_FOUND", "Media asset not found.");
          await connectMongo();
          const input = mediaMetadataInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(await updateMediaAsset(params.assetId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.assetId))
            throw new ApiError(404, "NOT_FOUND", "Media asset not found.");
          await connectMongo();
          await deleteMediaAsset(params.assetId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
