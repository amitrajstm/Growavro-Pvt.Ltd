import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { z } from "zod";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { revokeUserSession } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";

const sessionActionSchema = z.object({ sessionId: z.string().optional() });

function assertUserId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "User not found.");
}

export const Route = createFileRoute("/api/admin/users/$userId/sessions")({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          assertUserId(params.userId);
          await connectMongo();
          const input = sessionActionSchema.parse(await readJson(request));
          return jsonSuccess(await revokeUserSession(params.userId, input.sessionId));
        }),
    },
  },
});
