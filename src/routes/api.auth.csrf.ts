import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { createCsrfResponse } from "@/server/security/csrf";

export const Route = createFileRoute("/api/auth/csrf")({
  server: {
    handlers: {
      GET: async () => createCsrfResponse(),
    },
  },
});
