import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  deleteTrustedBrand,
  getTrustedBrand,
  updateTrustedBrand,
} from "@/server/services/phase-2d.service";
import { requireAdminOnly } from "@/server/services/session.service";
import { trustedBrandPatchSchema } from "@/server/validation/phase-2d";

function assertBrandId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Trusted brand not found.");
}

export const Route = createFileRoute("/api/admin/trusted-brands/$brandId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdminOnly(request);
          assertBrandId(params.brandId);
          await connectMongo();
          return jsonSuccess(await getTrustedBrand(params.brandId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOnly(request);
          assertBrandId(params.brandId);
          await connectMongo();
          const input = trustedBrandPatchSchema.parse(await readJson(request));
          return jsonSuccess(await updateTrustedBrand(params.brandId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdminOnly(request);
          assertBrandId(params.brandId);
          await connectMongo();
          return jsonSuccess(await deleteTrustedBrand(params.brandId));
        }),
    },
  },
});
