import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { requireAdmin } from "@/server/services/session.service";
import { listMediaAssets, uploadMediaAsset } from "@/server/services/content.service";
import { mediaMetadataInputSchema } from "@/server/validation/content";
import { ApiError } from "@/server/http/errors";

function listOptions(request: Request) {
  const url = new URL(request.url);
  return {
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 25),
    search: url.searchParams.get("search") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    status: url.searchParams.get("type") ?? undefined,
  };
}

export const Route = createFileRoute("/api/admin/media")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handleApi(async () => {
          await requireAdmin(request);
          await connectMongo();
          return jsonSuccess(await listMediaAssets(listOptions(request)));
        }),
      POST: async ({ request }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          assertRateLimit(`media-upload:${session.safeUser.id}:${getClientIp(request)}`, {
            windowMs: 15 * 60 * 1000,
            max: 30,
            message: "Too many uploads. Please wait and try again.",
          });
          await connectMongo();
          const form = await request.formData();
          const file = form.get("file");
          if (!(file instanceof File)) {
            throw new ApiError(400, "BAD_REQUEST", "Choose a file to upload.");
          }
          const meta = mediaMetadataInputSchema.parse({
            category: form.get("category") || "other",
            folder: form.get("folder") || "",
            altText: form.get("altText") || "",
            caption: form.get("caption") || "",
          });
          return jsonSuccess(
            await uploadMediaAsset({
              file,
              category: meta.category,
              folder: meta.folder,
              altText: meta.altText,
              caption: meta.caption,
              userId: session.safeUser.id,
            }),
            { status: 201 },
          );
        }),
    },
  },
});
