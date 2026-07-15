import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { z } from "zod";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess, readJson } from "@/server/http/response";
import { assertRateLimit, getClientIp } from "@/server/security/rate-limit";
import { unsubscribeNewsletter } from "@/server/services/phase-2d.service";

const unsubscribeSchema = z.object({ email: z.string().trim().email().max(320) });

export const Route = createFileRoute("/api/newsletter/unsubscribe")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        handleApi(async () => {
          const ip = getClientIp(request);
          assertRateLimit(`newsletter-unsubscribe:${ip}`, { windowMs: 15 * 60 * 1000, max: 8 });
          const input = unsubscribeSchema.parse(await readJson(request));
          await connectMongo();
          await unsubscribeNewsletter(input.email);
          return jsonSuccess({ ok: true });
        }),
    },
  },
});
