import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi } from "@/server/http/response";
import { createOAuthStartResponse } from "@/server/services/oauth.service";

export const Route = createFileRoute("/api/auth/linkedin")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          const redirect = new URL(request.url).searchParams.get("redirect") ?? undefined;
          return await createOAuthStartResponse("linkedin", redirect);
        }),
    },
  },
});
