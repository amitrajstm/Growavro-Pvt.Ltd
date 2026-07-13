import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi } from "@/server/http/response";
import { completeOAuthCallback } from "@/server/services/oauth.service";

export const Route = createFileRoute("/api/auth/linkedin/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => handleApi(async () => completeOAuthCallback("linkedin", request)),
    },
  },
});
