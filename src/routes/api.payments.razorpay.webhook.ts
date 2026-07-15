import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { handleRazorpayWebhook } from "@/server/services/client-portal.service";

export const Route = createFileRoute("/api/payments/razorpay/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => jsonSuccess(await handleRazorpayWebhook(request))),
    },
  },
});
