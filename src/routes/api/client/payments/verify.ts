import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { verifyRazorpayPayment } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { paymentVerifySchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/payments/verify")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          const input = paymentVerifySchema.parse(await readJson(request));
          return jsonSuccess(await verifyRazorpayPayment(session, input, request));
        }),
    },
  },
});
