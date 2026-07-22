import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getServerEnv, isRazorpayEnvAvailable } from "@/server/config/env";
import { handleApi, jsonSuccess } from "@/server/http/response";
import { getPublicAuthCapabilities } from "@/server/services/auth-providers.service";
import { getMediaStorageHealth } from "@/server/services/media-storage.service";
import { privateNoStoreHeaders } from "@/lib/http-cache";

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

async function capabilities(): Promise<PublicCapabilities> {
  const env = getServerEnv();
  const media = getMediaStorageHealth();
  const razorpayConfigured = isRazorpayEnvAvailable(env);
  return {
    auth: await getPublicAuthCapabilities(),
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
          jsonSuccess(await capabilities(), {
            headers: privateNoStoreHeaders(),
          }),
        ),
    },
  },
});
