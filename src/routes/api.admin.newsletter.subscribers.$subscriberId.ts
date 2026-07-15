import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  getNewsletterSubscriber,
  updateNewsletterSubscriber,
} from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { subscriberPatchSchema } from "@/server/validation/phase-2d";

function assertSubscriberId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Subscriber not found.");
}

export const Route = createFileRoute("/api/admin/newsletter/subscribers/$subscriberId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertSubscriberId(params.subscriberId);
          await connectMongo();
          return jsonSuccess(await getNewsletterSubscriber(params.subscriberId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertSubscriberId(params.subscriberId);
          await connectMongo();
          const input = subscriberPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateNewsletterSubscriber(params.subscriberId, input, session.safeUser.id),
          );
        }),
    },
  },
});
