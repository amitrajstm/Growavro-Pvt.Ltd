import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { connectMongo } from "@/server/db/mongodb";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { listPublicTrustedBrands } from "@/server/services/phase-2d.service";
import { publicApiHeaders } from "@/lib/http-cache";

export const Route = createFileRoute("/api/trusted-brands")({
  server: {
    handlers: {
      GET: async () =>
        handleApi(async () => {
          let rows: Awaited<ReturnType<typeof listPublicTrustedBrands>> = [];
          try {
            await connectMongo();
            rows = await listPublicTrustedBrands();
          } catch {
            rows = [];
          }
          return jsonSuccess(rows, {
            headers: publicApiHeaders(),
          });
        }),
    },
  },
});
