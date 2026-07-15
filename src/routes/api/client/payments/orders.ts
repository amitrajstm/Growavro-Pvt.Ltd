import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { createRazorpayOrder } from "@/server/services/client-portal.service";
import { requireClientSession } from "@/server/services/session.service";
import { paymentOrderSchema } from "@/server/validation/client-portal";

export const Route = createFileRoute("/api/client/payments/orders")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireClientSession(request);
          assertRateLimit(`payment-order:${session.safeUser.id}:${getClientIp(request)}`, {
            windowMs: 15 * 60 * 1000,
            max: 10,
            message: "Too many payment attempts. Please wait and try again.",
          });
          const input = paymentOrderSchema.parse(await readJson(request));
          return jsonSuccess(await createRazorpayOrder(session, input.invoiceId), { status: 201 });
        }),
    },
  },
});
