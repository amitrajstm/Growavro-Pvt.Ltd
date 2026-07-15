import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { healthSummary } from "@/server/services/client-portal.service";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => handleApi(async () => jsonSuccess(await healthSummary())),
    },
  },
});
