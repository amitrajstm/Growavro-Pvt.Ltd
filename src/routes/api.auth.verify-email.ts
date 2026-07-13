import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { verifyEmailSchema } from "@/server/validation/auth";
import { verifySignupEmail } from "@/server/services/auth.service";

export const Route = createFileRoute("/api/auth/verify-email")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const input = verifyEmailSchema.parse(await readJson(request));
          const { user, cookie } = await verifySignupEmail(request, input);
          const response = jsonSuccess({ user });
          response.headers.append("Set-Cookie", cookie);
          return response;
        }),
    },
  },
});
