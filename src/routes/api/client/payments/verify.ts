import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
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
          assertRateLimit(`payment-verify:${session.safeUser.id}:${getClientIp(request)}`, {
            windowMs: 15 * 60 * 1000,
            max: 20,
            message: "Too many payment verification attempts. Please wait and try again.",
          });
          const input = paymentVerifySchema.parse(await readJson(request));
          return jsonSuccess(await verifyRazorpayPayment(session, input, request));
        }),
    },
  },
});
