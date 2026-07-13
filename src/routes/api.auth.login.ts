import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { getServerEnv } from "@/server/config/env";
import { loginSchema } from "@/server/validation/auth";
import { loginLocal } from "@/server/services/auth.service";
import { writeAuditLog } from "@/server/services/audit.service";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const env = getServerEnv();
          assertRateLimit(`login:${getClientIp(request)}`, {
            windowMs: env.authRateLimitWindowMinutes * 60 * 1000,
            max: env.authRateLimitMaxRequests,
          });
          const input = loginSchema.parse(await readJson(request));
          const { user, cookie } = await loginLocal(request, input);
          const response = jsonSuccess({ user });
          response.headers.append("Set-Cookie", cookie);
          await writeAuditLog(request, {
            userId: user.id,
            action: "auth.login",
            entityType: "user",
            entityId: user.id,
          });
          return response;
        }),
    },
  },
});
