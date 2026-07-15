import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { ContactSubmissionModel } from "@/server/models/ContactSubmission";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { createLeadFromContactSubmission } from "@/server/services/phase-2b.service";
import { getAuthSession } from "@/server/services/session.service";
import { hmac, normalizeEmail } from "@/server/utils/crypto";
import { contactSubmissionSchema } from "@/server/validation/submissions";

export const Route = createFileRoute("/api/contact")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          const ip = getClientIp(request);
          assertRateLimit(`contact:${ip}`, { windowMs: 15 * 60 * 1000, max: 8 });
          const input = contactSubmissionSchema.parse(await readJson(request));
          if (input.website) throw new ApiError(400, "BAD_REQUEST", "Invalid submission.");
          await connectMongo();
          const session = await getAuthSession(request);
          const submission = await ContactSubmissionModel.create({
            userId: session?.user._id,
            name: input.name,
            email: normalizeEmail(input.email),
            phone: input.phone,
            company: input.business,
            country: input.country,
            service: input.service,
            budget: input.budget,
            timeline: input.timeline,
            message: input.message,
            preferredContactMethod: input.contact,
            sourceRoute: input.sourceRoute ?? "/contact",
            ipHash: hmac(ip, "submission-ip"),
            userAgent: request.headers.get("user-agent") ?? undefined,
          });
          await createLeadFromContactSubmission(submission);
          return jsonSuccess({ ok: true }, { status: 201 });
        }),
    },
  },
});
