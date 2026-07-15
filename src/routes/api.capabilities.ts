import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getServerEnv } from "@/server/config/env";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getMediaStorageHealth } from "@/server/services/media-storage.service";

export interface PublicCapabilities {
  auth: {
    local: boolean;
    google: boolean;
    linkedin: boolean;
  };
  payments: {
    online: boolean;
    provider?: "razorpay";
  };
  newsletter: boolean;
  mediaPublicDelivery: boolean;
}

function capabilities(): PublicCapabilities {
  const env = getServerEnv();
  const media = getMediaStorageHealth();
  const razorpayConfigured = Boolean(env.razorpayKeyId && env.razorpayKeySecret);
  return {
    auth: {
      local: true,
      google: Boolean(env.googleClientId && env.googleClientSecret && env.googleCallbackUrl),
      linkedin: Boolean(
        env.linkedinClientId && env.linkedinClientSecret && env.linkedinCallbackUrl,
      ),
    },
    payments: {
      online: razorpayConfigured,
      provider: razorpayConfigured ? "razorpay" : undefined,
    },
    newsletter: true,
    mediaPublicDelivery: media.configured,
  };
}

export const Route = createFileRoute("/api/capabilities")({
  server: {
    handlers: {
      GET: async () =>
        handleApi(async () =>
          jsonSuccess(capabilities(), {
            headers: { "Cache-Control": "public, max-age=60" },
          }),
        ),
    },
  },
});
