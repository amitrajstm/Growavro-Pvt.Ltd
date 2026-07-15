import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import {
  getClientSupportTicket,
  replyClientSupportTicket,
  updateClientSupportTicketStatus,
} from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import {
  supportTicketActionSchema,
  supportTicketReplySchema,
} from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/support/$ticketId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          if (!isValidObjectId(params.ticketId))
            throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          return jsonSuccess(await getClientSupportTicket(session, params.ticketId));
        }),
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          if (!isValidObjectId(params.ticketId))
            throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          const input = supportTicketReplySchema.parse(await readJson(request));
          return jsonSuccess(await replyClientSupportTicket(session, params.ticketId, input));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          if (!isValidObjectId(params.ticketId))
            throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
          await connectMongo();
          const session = await requireClientSession(request);
          const input = supportTicketActionSchema.parse(await readJson(request));
          return jsonSuccess(
            await updateClientSupportTicketStatus(session, params.ticketId, input.status),
          );
        }),
    },
  },
});
