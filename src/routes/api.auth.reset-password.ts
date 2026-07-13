import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { resetPasswordSchema } from "@/server/validation/auth";
import { resetPasswordWithOtp } from "@/server/services/auth.service";

export const Route = createFileRoute("/api/auth/reset-password")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const input = resetPasswordSchema.parse(await readJson(request));
          await resetPasswordWithOtp(input);
          return jsonSuccess({ ok: true }, { message: "Password updated." });
        }),
    },
  },
});
