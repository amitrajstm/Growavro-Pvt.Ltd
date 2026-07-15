import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertOperationalAccess } from "@/server/security/operational-access";
import { runBackgroundJobs } from "@/server/services/background-jobs.service";

export const Route = createFileRoute("/api/jobs/run")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          await assertOperationalAccess(request, { requireCsrfForAdmin: true });
          return jsonSuccess(await runBackgroundJobs());
        }),
    },
  },
});
