import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteTeamMember, updateTeamMember } from "@/server/services/content.service";
import { teamMemberPatchSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/team/$memberId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.memberId))
            throw new ApiError(404, "NOT_FOUND", "Team member not found.");
          await connectMongo();
          const input = teamMemberPatchSchema.parse(await readJson(request));
          return jsonSuccess(await updateTeamMember(params.memberId, input, session.safeUser.id));
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.memberId))
            throw new ApiError(404, "NOT_FOUND", "Team member not found.");
          await connectMongo();
          await deleteTeamMember(params.memberId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
