import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { getServerEnv } from "@/server/config/env";
import { forgotPasswordSchema } from "@/server/validation/auth";
import { requestPasswordReset } from "@/server/services/auth.service";

export const Route = createFileRoute("/api/auth/forgot-password")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const env = getServerEnv();
          assertRateLimit(`forgot:${getClientIp(request)}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: env.authRateLimitMaxRequests,
          });
          const input = forgotPasswordSchema.parse(await readJson(request));
          await requestPasswordReset(input);
          return jsonSuccess({
            message: "If an account exists for that email, a reset code has been sent.",
          });
        }),
    },
  },
});
