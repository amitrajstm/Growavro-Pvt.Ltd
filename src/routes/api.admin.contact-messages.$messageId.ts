import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import {
  deleteContactMessage,
  getContactMessage,
  updateContactMessage,
} from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { contactMessagePatchSchema } from "@/server/validation/phase-2b";

function assertMessageId(messageId: string) {
  if (!isValidObjectId(messageId))
    throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
}

export const Route = createFileRoute("/api/admin/contact-messages/$messageId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertMessageId(params.messageId);
          await connectMongo();
          return jsonSuccess(await getContactMessage(params.messageId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertMessageId(params.messageId);
          await connectMongo();
          const input = contactMessagePatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateContactMessage(params.messageId, input, session.safeUser.id),
          );
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertMessageId(params.messageId);
          await connectMongo();
          await deleteContactMessage(params.messageId);
          await writeAuditLog(request, {
            userId: session.safeUser.id,
            action: "contact_message.delete",
            entityType: "ContactSubmission",
            entityId: params.messageId,
          });
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
