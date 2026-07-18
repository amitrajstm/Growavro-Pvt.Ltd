import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  cancelNewsletterCampaign,
  duplicateNewsletterCampaign,
  scheduleNewsletterCampaign,
  sendCampaignTest,
} from "@/server/services/phase-2d.service";
import { requireAdminOrEmployee, requirePermission } from "@/server/services/session.service";
import { campaignActionSchema } from "@/server/validation/phase-2d";

function assertCampaignId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Campaign not found.");
}

export const Route = createFileRoute("/api/admin/newsletter/campaigns/$campaignId/action")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOrEmployee(request);
          assertCampaignId(params.campaignId);
          await connectMongo();
          const input = campaignActionSchema.parse(await readJson(request));
          if (input.action === "duplicate") {
            await requirePermission(session, "newsletter", "create");
            return jsonSuccess(
              await duplicateNewsletterCampaign(params.campaignId, session.safeUser.id),
            );
          }
          if (input.action === "schedule") {
            await requirePermission(session, "newsletter", "publish");
            return jsonSuccess(
              await scheduleNewsletterCampaign(
                params.campaignId,
                input.scheduledAt ?? "",
                session.safeUser.id,
              ),
            );
          }
          if (input.action === "cancel") {
            await requirePermission(session, "newsletter", "edit");
            return jsonSuccess(
              await cancelNewsletterCampaign(params.campaignId, session.safeUser.id),
            );
          }
          if (input.action === "send-test") {
            await requirePermission(session, "newsletter", "publish");
            return jsonSuccess(await sendCampaignTest(params.campaignId, input.testEmail ?? ""));
          }
          throw new ApiError(400, "BAD_REQUEST", "Unsupported campaign action.");
        }),
    },
  },
});
