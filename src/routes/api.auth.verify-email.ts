import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { getServerEnv } from "@/server/config/env";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { verifyEmailSchema } from "@/server/validation/auth";
import { verifySignupEmail } from "@/server/services/auth.service";

export const Route = createFileRoute("/api/auth/verify-email")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const env = getServerEnv();
          const input = verifyEmailSchema.parse(await readJson(request));
          assertRateLimit(`verify-email-ip:${getClientIp(request)}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: env.authRateLimitMaxRequests,
          });
          assertRateLimit(`verify-email:${input.email}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: env.otpMaxAttempts,
            message: "Too many verification attempts. Please request a new code later.",
          });
          const { user, cookie } = await verifySignupEmail(request, input);
          const response = jsonSuccess({ user });
          response.headers.append("Set-Cookie", cookie);
          return response;
        }),
    },
  },
});
