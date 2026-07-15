import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { createTrustedBrand, listTrustedBrands } from "@/server/services/phase-2d.service";
import { requireAdminOnly } from "@/server/services/session.service";
import { trustedBrandInputSchema } from "@/server/validation/phase-2d";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 50),
    search: url.searchParams.get("search") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/trusted-brands")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdminOnly(request);
          await connectMongo();
          return jsonSuccess(await listTrustedBrands(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdminOnly(request);
          await connectMongo();
          const input = trustedBrandInputSchema.parse(await readJson(request));
          return jsonSuccess(await createTrustedBrand(input, session.safeUser.id), {
            status: 201,
          });
        }),
    },
  },
});
