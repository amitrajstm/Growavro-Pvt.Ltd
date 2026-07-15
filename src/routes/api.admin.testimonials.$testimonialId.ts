import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo, isValidObjectId } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertCsrf } from "@/server/security/csrf";
import { requireAdmin } from "@/server/services/session.service";
import { deleteTestimonial, updateTestimonial } from "@/server/services/content.service";
import { testimonialInputSchema } from "@/server/validation/content";

export const Route = createFileRoute("/api/admin/testimonials/$testimonialId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          const session = await requireAdmin(request);
          if (!isValidObjectId(params.testimonialId))
            throw new ApiError(404, "NOT_FOUND", "Testimonial not found.");
          await connectMongo();
          const input = testimonialInputSchema.partial().parse(await readJson(request));
          return jsonSuccess(
            await updateTestimonial(params.testimonialId, input, session.safeUser.id),
          );
        }),
      DELETE: async ({ request, params }) =>
        handleApi(async () => {
          assertCsrf(request);
          await requireAdmin(request);
          if (!isValidObjectId(params.testimonialId))
            throw new ApiError(404, "NOT_FOUND", "Testimonial not found.");
          await connectMongo();
          await deleteTestimonial(params.testimonialId);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
