import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { writeAuditLog } from "@/server/services/audit.service";
import { bulkContactMessages } from "@/server/services/phase-2b.service";
import { requireAdmin } from "@/server/services/session.service";
import { contactMessageBulkSchema } from "@/server/validation/phase-2b";

export const Route = createFileRoute("/api/admin/contact-messages/bulk")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          await connectMongo();
          const input = contactMessageBulkSchema.parse(await readJson(request));
          await bulkContactMessages(input.ids, input.patch, input.delete);
          if (input.delete) {
            await writeAuditLog(request, {
              userId: session.safeUser.id,
              action: "contact_message.bulk_delete",
              entityType: "ContactSubmission",
              metadata: { count: input.ids.length },
            });
          }
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
