import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { ApiError } from "@/server/http/errors";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { QuoteRequestModel } from "@/server/models/QuoteRequest";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { createLeadFromQuoteRequest } from "@/server/services/phase-2b.service";
import { getAuthSession } from "@/server/services/session.service";
import { hmac, normalizeEmail } from "@/server/utils/crypto";
import { quoteRequestSchema } from "@/server/validation/submissions";

export const Route = createFileRoute("/api/quote")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          const ip = getClientIp(request);
          assertRateLimit(`quote:${ip}`, { windowMs: 15 * 60 * 1000, max: 8 });
          const input = quoteRequestSchema.parse(await readJson(request));
          if (input.website) throw new ApiError(400, "BAD_REQUEST", "Invalid submission.");
          await connectMongo();
          const session = await getAuthSession(request);
          const quote = await QuoteRequestModel.create({
            userId: session?.user._id,
            name: input.name,
            email: normalizeEmail(input.email),
            phone: input.phone,
            company: input.business,
            country: input.country,
            service: input.service,
            budget: input.budget,
            timeline: input.timeline,
            message: input.description,
            sourceRoute: input.sourceRoute ?? "/get-quote",
            ipHash: hmac(ip, "submission-ip"),
            userAgent: request.headers.get("user-agent") ?? undefined,
          });
          await createLeadFromQuoteRequest(quote);
          return jsonSuccess({ ok: true }, { status: 201 });
        }),
    },
  },
});
