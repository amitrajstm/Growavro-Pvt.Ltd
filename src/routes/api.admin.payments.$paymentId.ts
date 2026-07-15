import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { getPayment, updatePayment } from "@/server/services/phase-2d.service";
import { requireAdmin } from "@/server/services/session.service";
import { paymentPatchSchema } from "@/server/validation/phase-2d";

function assertPaymentId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "NOT_FOUND", "Payment not found.");
}

export const Route = createFileRoute("/api/admin/payments/$paymentId")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        handleApi(async () => {
          await requireAdmin(request);
          assertPaymentId(params.paymentId);
          await connectMongo();
          return jsonSuccess(await getPayment(params.paymentId));
        }),
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertPaymentId(params.paymentId);
          await connectMongo();
          const input = paymentPatchSchema.parse(await readJson(request));
          return jsonSuccess(
            await updatePayment(params.paymentId, input, session.safeUser.id, request),
          );
        }),
    },
  },
});
