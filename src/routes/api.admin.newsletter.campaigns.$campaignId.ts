import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  deleteNewsletterCampaign,
  getNewsletterCampaign,
  updateNewsletterCampaign,
} from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { campaignPatchSchema } from "@/server/validation/phase-2d";

function assertCampaignId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
}

export const Route = createFileRoute("/api/admin/newsletter/campaigns/$campaignId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertCampaignId(params.campaignId);
          await connectMongo();
          return jsonSuccess(await getNewsletterCampaign(params.campaignId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertCampaignId(params.campaignId);
          await connectMongo();
          const input = campaignPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateNewsletterCampaign(params.campaignId, input, session.safeUser.id),
          );
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          assertCampaignId(params.campaignId);
          await connectMongo();
          await deleteNewsletterCampaign(params.campaignId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
