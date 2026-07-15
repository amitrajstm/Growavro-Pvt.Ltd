import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import {
  createClientSupportTicket,
  listClientSupportTickets,
} from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { supportTicketCreateSchema } from "@/server/validation/client-portal";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 25),
    status: url.searchParams.get("status") ?? undefined,
  };
}

export const Route = createFileRoute("/api/client/support")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const session = await requireClientSession(request);
          return jsonSuccess(await listClientSupportTickets(session, listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          assertRateLimit(`client-support:${session.safeUser.id}:${getClientIp(request)}`, {
            windowMs: 15 * 60 * 1000,
            max: 10,
            message: "Too many support requests. Please wait and try again.",
          });
          const input = supportTicketCreateSchema.parse(await readJson(request));
          return jsonSuccess(await createClientSupportTicket(session, input), { status: 201 });
        }),
    },
  },
});
