import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { addContactMessageNote } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { internalNoteInputSchema } from "@/server/validation/phase-2b";

export const Route = createFileRoute("/api/admin/contact-messages/$messageId/notes")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.messageId))
            throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
          await connectMongo();
          const input = internalNoteInputSchema.parse(await readJson(request));
          return jsonSuccess(
            await addContactMessageNote(params.messageId, input.body, session.safeUser.id),
          );
        }),
    },
  },
});
