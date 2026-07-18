import {
  normalizeAuthenticationProviderSettings,
  resolveAdminAuthenticationProviderSettings,
  resolvePublicAuthCapabilities,
  type AdminAuthenticationProviderSettings,
  type PublicAuthCapabilities,
} from "@/lib/auth-provider-settings";
import { connectMongo } from "@/server/db/mongodb";
import { getServerEnv, isLinkedInEnvAvailable } from "@/server/config/env";
import { ApiError } from "@/server/http/errors";
import { WebsiteSettingsModel } from "@/server/models/WebsiteSettings";

export type OAuthProvider = "google" | "linkedin";

function providerConfiguration() {
  const env = getServerEnv();
  return {
    googleConfigured: Boolean(
      env.googleClientId && env.googleClientSecret && env.googleCallbackUrl,
    ),
    // Env-disabled LinkedIn is treated as not configured for public capabilities.
    linkedinConfigured: isLinkedInEnvAvailable(env),
  };
}

async function getStoredAuthenticationSettings() {
  await connectMongo();
  const doc = await WebsiteSettingsModel.findOne({ key: "global" }).select("authentication");
  return normalizeAuthenticationProviderSettings(doc?.authentication);
}

export async function getPublicAuthCapabilities(): Promise<PublicAuthCapabilities> {
  return resolvePublicAuthCapabilities(
    await getStoredAuthenticationSettings(),
    providerConfiguration(),
  );
}

export async function getAdminAuthenticationProviderSettings(): Promise<AdminAuthenticationProviderSettings> {
  return resolveAdminAuthenticationProviderSettings(
    await getStoredAuthenticationSettings(),
    providerConfiguration(),
  );
}

export function assertOAuthProviderCapability(
  provider: OAuthProvider,
  capabilities: PublicAuthCapabilities,
): void {
  if (provider === "google" && capabilities.google) return;
  if (provider === "linkedin" && capabilities.linkedin) return;
  const label = provider === "linkedin" ? "LinkedIn" : "Google";
  throw new ApiError(403, "FORBIDDEN", `${label} login is currently unavailable.`);
}

export async function assertOAuthProviderAvailable(provider: OAuthProvider): Promise<void> {
  assertOAuthProviderCapability(provider, await getPublicAuthCapabilities());
}
