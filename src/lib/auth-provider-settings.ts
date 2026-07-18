export interface AuthenticationProviderSettings {
  localLoginEnabled: boolean;
  googleOAuthEnabled: boolean;
  linkedinOAuthEnabled: boolean;
}

export interface AuthProviderConfiguration {
  googleConfigured: boolean;
  linkedinConfigured: boolean;
}

export interface PublicAuthCapabilities {
  local: boolean;
  google: boolean;
  linkedin: boolean;
}

export interface AdminAuthenticationProviderSettings extends AuthenticationProviderSettings {
  googleOAuthConfigured: boolean;
  linkedinOAuthConfigured: boolean;
  googleOAuthAvailable: boolean;
  linkedinOAuthAvailable: boolean;
}

export const DEFAULT_AUTHENTICATION_PROVIDER_SETTINGS: AuthenticationProviderSettings = {
  localLoginEnabled: true,
  googleOAuthEnabled: true,
  linkedinOAuthEnabled: true,
};

export function normalizeAuthenticationProviderSettings(
  value: unknown,
): AuthenticationProviderSettings {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    localLoginEnabled:
      typeof input.localLoginEnabled === "boolean"
        ? input.localLoginEnabled
        : DEFAULT_AUTHENTICATION_PROVIDER_SETTINGS.localLoginEnabled,
    googleOAuthEnabled:
      typeof input.googleOAuthEnabled === "boolean"
        ? input.googleOAuthEnabled
        : DEFAULT_AUTHENTICATION_PROVIDER_SETTINGS.googleOAuthEnabled,
    linkedinOAuthEnabled:
      typeof input.linkedinOAuthEnabled === "boolean"
        ? input.linkedinOAuthEnabled
        : DEFAULT_AUTHENTICATION_PROVIDER_SETTINGS.linkedinOAuthEnabled,
  };
}

export function resolvePublicAuthCapabilities(
  settings: AuthenticationProviderSettings,
  configuration: AuthProviderConfiguration,
): PublicAuthCapabilities {
  return {
    local: settings.localLoginEnabled,
    google: configuration.googleConfigured && settings.googleOAuthEnabled,
    linkedin: configuration.linkedinConfigured && settings.linkedinOAuthEnabled,
  };
}

export function resolveAdminAuthenticationProviderSettings(
  settings: AuthenticationProviderSettings,
  configuration: AuthProviderConfiguration,
): AdminAuthenticationProviderSettings {
  const capabilities = resolvePublicAuthCapabilities(settings, configuration);
  return {
    ...settings,
    googleOAuthConfigured: configuration.googleConfigured,
    linkedinOAuthConfigured: configuration.linkedinConfigured,
    googleOAuthAvailable: capabilities.google,
    linkedinOAuthAvailable: capabilities.linkedin,
  };
}
