import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { subscribeToNewsletter } from "@/server/services/phase-2d.service";
import { newsletterSubscribeSchema } from "@/server/validation/phase-2d";

export const Route = createFileRoute("/api/newsletter/subscribe")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          const ip = getClientIp(request);
          assertRateLimit(`newsletter:${ip}`, { windowMs: 15 * 60 * 1000, max: 8 });
          const input = newsletterSubscribeSchema.parse(await readJson(request));
          if (input.honeypot) throw new ApiError(400, "BAD_REQUEST", "Invalid subscription.");
          await connectMongo();
          await subscribeToNewsletter(input, request);
          return jsonSuccess({
            ok: true,
            message: "If that email can be subscribed, we will process the request.",
          });
        }),
    },
  },
});
