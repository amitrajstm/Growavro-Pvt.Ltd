import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { getServerEnv } from "@/server/config/env";
import { signupSchema } from "@/server/validation/auth";
import { signupLocal } from "@/server/services/auth.service";

export const Route = createFileRoute("/api/auth/signup")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const env = getServerEnv();
          assertRateLimit(`signup:${getClientIp(request)}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: env.authRateLimitMaxRequests,
          });
          const input = signupSchema.parse(await readJson(request));
          assertRateLimit(`signup-email:${input.email}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: Math.max(3, Math.floor(env.authRateLimitMaxRequests / 2)),
            message: "Too many signup attempts for this email. Please wait and try again.",
          });
          const result = await signupLocal(request, input);
          return jsonSuccess(result, { status: 201 });
        }),
    },
  },
});
