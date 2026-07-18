import assert from "node:assert/strict";

import {
  EnvError,
  assertProductionServerEnv,
  isAllowedLocalPreviewUrl,
  isLinkedInEnvAvailable,
  isRazorpayEnvAvailable,
  parseBooleanEnv,
  requireProductionPublicUrl,
  resetProductionEnvValidationForTests,
} from "../../src/server/config/env.ts";
import {
  normalizeAuthenticationProviderSettings,
  resolvePublicAuthCapabilities,
} from "../../src/lib/auth-provider-settings.ts";
import { assertOAuthProviderCapability } from "../../src/server/services/auth-providers.service.ts";
import { ApiError } from "../../src/server/http/errors.ts";

const ENV_KEYS = [
  "NODE_ENV",
  "APP_URL",
  "VITE_SITE_URL",
  "ALLOW_INSECURE_LOCAL_PREVIEW",
  "LINKEDIN_OAUTH_ENABLED",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  "LINKEDIN_CALLBACK_URL",
  "RAZORPAY_ENABLED",
  "MONGODB_URI",
  "MONGODB_DB_NAME",
  "SESSION_SECRET",
  "COOKIE_SECRET",
  "CSRF_SECRET",
  "TOKEN_ENCRYPTION_KEY",
  "SMTP_HOST",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "EMAIL_FROM_ADDRESS",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_CALLBACK_URL",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "CRON_SECRET",
  "MEDIA_STORAGE_PROVIDER",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
] as const;

const savedEnv: Record<string, string | undefined> = {};

function snapshotEnv(): void {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
  }
}

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  resetProductionEnvValidationForTests();
}

function clearManagedEnv(): void {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  resetProductionEnvValidationForTests();
}

function baseProductionEnv(overrides: Record<string, string> = {}): void {
  clearManagedEnv();
  Object.assign(process.env, {
    NODE_ENV: "production",
    APP_URL: "https://example.com",
    VITE_SITE_URL: "https://example.com",
    ALLOW_INSECURE_LOCAL_PREVIEW: "false",
    LINKEDIN_OAUTH_ENABLED: "false",
    RAZORPAY_ENABLED: "false",
    MONGODB_URI: "mongodb://127.0.0.1:27017/growavro",
    MONGODB_DB_NAME: "growavro",
    SESSION_SECRET: "session-secret-value-32chars-min",
    COOKIE_SECRET: "cookie-secret-value-32chars-minxx",
    CSRF_SECRET: "csrf-secret-value-32chars-minxxx",
    TOKEN_ENCRYPTION_KEY: "token-encryption-key-32chars-min",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASSWORD: "smtp-password",
    EMAIL_FROM_ADDRESS: "no-reply@example.com",
    GOOGLE_CLIENT_ID: "google-client-id",
    GOOGLE_CLIENT_SECRET: "google-client-secret",
    GOOGLE_CALLBACK_URL: "https://example.com/api/auth/google/callback",
    RAZORPAY_KEY_ID: "rzp_test_key",
    RAZORPAY_KEY_SECRET: "rzp_test_secret",
    RAZORPAY_WEBHOOK_SECRET: "rzp_webhook_secret",
    CRON_SECRET: "cron-secret",
    MEDIA_STORAGE_PROVIDER: "cloudinary",
    CLOUDINARY_CLOUD_NAME: "demo-cloud",
    CLOUDINARY_API_KEY: "cloudinary-key",
    CLOUDINARY_API_SECRET: "cloudinary-secret",
    ...overrides,
  });
}

function expectEnvError(fn: () => void, messageIncludes: string): void {
  resetProductionEnvValidationForTests();
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof EnvError);
    assert.match(error.message, new RegExp(messageIncludes));
    return true;
  });
}

function testParseBooleanEnv(): void {
  assert.equal(parseBooleanEnv(undefined, false), false);
  assert.equal(parseBooleanEnv("", false), false);
  assert.equal(parseBooleanEnv("false", true), false);
  assert.equal(parseBooleanEnv("true", false), true);
  assert.throws(() => parseBooleanEnv("yes"), EnvError);
  assert.throws(() => parseBooleanEnv("1"), EnvError);
}

function testLocalPreviewUrlHelper(): void {
  assert.equal(isAllowedLocalPreviewUrl(new URL("http://localhost:3000"), false), false);
  assert.equal(isAllowedLocalPreviewUrl(new URL("http://localhost:3000"), true), true);
  assert.equal(isAllowedLocalPreviewUrl(new URL("http://127.0.0.1:3000"), true), true);
  assert.equal(isAllowedLocalPreviewUrl(new URL("http://[::1]:3000"), true), true);
  assert.equal(isAllowedLocalPreviewUrl(new URL("http://example.com"), true), false);
  assert.equal(isAllowedLocalPreviewUrl(new URL("https://localhost:3000"), true), false);
}

function testRequireProductionPublicUrl(): void {
  assert.equal(
    requireProductionPublicUrl("APP_URL", "https://example.com", false),
    "https://example.com",
  );
  assert.throws(
    () => requireProductionPublicUrl("APP_URL", "http://example.com", false),
    (error: unknown) =>
      error instanceof EnvError && error.message === "APP_URL must use HTTPS in production.",
  );
  assert.throws(
    () => requireProductionPublicUrl("APP_URL", "http://localhost:3000", false),
    (error: unknown) =>
      error instanceof EnvError && error.message === "APP_URL must use HTTPS in production.",
  );
  assert.equal(
    requireProductionPublicUrl("APP_URL", "http://localhost:3000", true),
    "http://localhost:3000",
  );
  assert.equal(
    requireProductionPublicUrl("APP_URL", "http://127.0.0.1:3000", true),
    "http://127.0.0.1:3000",
  );
  assert.equal(
    requireProductionPublicUrl("APP_URL", "http://[::1]:3000", true),
    "http://[::1]:3000",
  );
  assert.throws(
    () => requireProductionPublicUrl("APP_URL", "http://example.com", true),
    (error: unknown) =>
      error instanceof EnvError && error.message === "APP_URL must use HTTPS in production.",
  );
  assert.throws(() => requireProductionPublicUrl("APP_URL", "//example.com", true), EnvError);
}

function testProductionHttpsPasses(): void {
  baseProductionEnv();
  assert.doesNotThrow(() => assertProductionServerEnv());
}

function testProductionPublicHttpFails(): void {
  baseProductionEnv({
    APP_URL: "http://example.com",
    VITE_SITE_URL: "http://example.com",
    ALLOW_INSECURE_LOCAL_PREVIEW: "false",
  });
  expectEnvError(() => assertProductionServerEnv(), "APP_URL must use HTTPS in production");
}

function testLocalHttpPreviewFlagFalseFails(): void {
  baseProductionEnv({
    APP_URL: "http://localhost:3000",
    VITE_SITE_URL: "http://localhost:3000",
    ALLOW_INSECURE_LOCAL_PREVIEW: "false",
  });
  expectEnvError(() => assertProductionServerEnv(), "APP_URL must use HTTPS in production");
}

function testLocalHttpPreviewFlagTruePasses(): void {
  baseProductionEnv({
    APP_URL: "http://localhost:3000",
    VITE_SITE_URL: "http://localhost:3000",
    ALLOW_INSECURE_LOCAL_PREVIEW: "true",
    GOOGLE_CALLBACK_URL: "http://localhost:3000/api/auth/google/callback",
  });
  assert.doesNotThrow(() => assertProductionServerEnv());
}

function testLoopbackPreviewVariantsPass(): void {
  baseProductionEnv({
    APP_URL: "http://127.0.0.1:3000",
    VITE_SITE_URL: "http://127.0.0.1:3000",
    ALLOW_INSECURE_LOCAL_PREVIEW: "true",
    GOOGLE_CALLBACK_URL: "http://127.0.0.1:3000/api/auth/google/callback",
  });
  assert.doesNotThrow(() => assertProductionServerEnv());

  baseProductionEnv({
    APP_URL: "http://[::1]:3000",
    VITE_SITE_URL: "http://[::1]:3000",
    ALLOW_INSECURE_LOCAL_PREVIEW: "true",
    GOOGLE_CALLBACK_URL: "http://[::1]:3000/api/auth/google/callback",
  });
  assert.doesNotThrow(() => assertProductionServerEnv());
}

function testNonLoopbackHttpWithPreviewFlagFails(): void {
  baseProductionEnv({
    APP_URL: "http://example.com",
    VITE_SITE_URL: "http://example.com",
    ALLOW_INSECURE_LOCAL_PREVIEW: "true",
  });
  expectEnvError(() => assertProductionServerEnv(), "APP_URL must use HTTPS in production");
}

function testLinkedInDisabledMissingCredentialsPasses(): void {
  baseProductionEnv({
    LINKEDIN_OAUTH_ENABLED: "false",
  });
  delete process.env.LINKEDIN_CLIENT_ID;
  delete process.env.LINKEDIN_CLIENT_SECRET;
  delete process.env.LINKEDIN_CALLBACK_URL;
  assert.doesNotThrow(() => assertProductionServerEnv());
  assert.equal(
    isLinkedInEnvAvailable({
      linkedinOAuthEnabled: false,
      linkedinClientId: undefined,
      linkedinClientSecret: undefined,
      linkedinCallbackUrl: undefined,
    }),
    false,
  );
}

function testLinkedInEnabledMissingClientIdFails(): void {
  baseProductionEnv({
    LINKEDIN_OAUTH_ENABLED: "true",
    LINKEDIN_CLIENT_SECRET: "linkedin-secret",
    LINKEDIN_CALLBACK_URL: "https://example.com/api/auth/linkedin/callback",
  });
  delete process.env.LINKEDIN_CLIENT_ID;
  expectEnvError(
    () => assertProductionServerEnv(),
    "LinkedIn OAuth is enabled, but its required server configuration is incomplete",
  );
}

function testLinkedInEnabledMissingClientSecretFails(): void {
  baseProductionEnv({
    LINKEDIN_OAUTH_ENABLED: "true",
    LINKEDIN_CLIENT_ID: "linkedin-client-id",
    LINKEDIN_CALLBACK_URL: "https://example.com/api/auth/linkedin/callback",
  });
  delete process.env.LINKEDIN_CLIENT_SECRET;
  expectEnvError(
    () => assertProductionServerEnv(),
    "LinkedIn OAuth is enabled, but its required server configuration is incomplete",
  );
}

function testLinkedInEnabledMissingCallbackFails(): void {
  baseProductionEnv({
    LINKEDIN_OAUTH_ENABLED: "true",
    LINKEDIN_CLIENT_ID: "linkedin-client-id",
    LINKEDIN_CLIENT_SECRET: "linkedin-secret",
  });
  delete process.env.LINKEDIN_CALLBACK_URL;
  expectEnvError(
    () => assertProductionServerEnv(),
    "LinkedIn OAuth is enabled, but its required server configuration is incomplete",
  );
}

function testLinkedInEnabledCompletePasses(): void {
  baseProductionEnv({
    LINKEDIN_OAUTH_ENABLED: "true",
    LINKEDIN_CLIENT_ID: "linkedin-client-id",
    LINKEDIN_CLIENT_SECRET: "linkedin-secret",
    LINKEDIN_CALLBACK_URL: "https://example.com/api/auth/linkedin/callback",
  });
  assert.doesNotThrow(() => assertProductionServerEnv());
  assert.equal(
    isLinkedInEnvAvailable({
      linkedinOAuthEnabled: true,
      linkedinClientId: "linkedin-client-id",
      linkedinClientSecret: "linkedin-secret",
      linkedinCallbackUrl: "https://example.com/api/auth/linkedin/callback",
    }),
    true,
  );
}

function testRazorpayDisabledMissingCredentialsPasses(): void {
  baseProductionEnv({
    RAZORPAY_ENABLED: "false",
  });
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  assert.doesNotThrow(() => assertProductionServerEnv());
  assert.equal(
    isRazorpayEnvAvailable({
      razorpayEnabled: false,
      razorpayKeyId: undefined,
      razorpayKeySecret: undefined,
      razorpayWebhookSecret: undefined,
    }),
    false,
  );
}

function testRazorpayEnabledMissingCredentialsFails(): void {
  baseProductionEnv({
    RAZORPAY_ENABLED: "true",
  });
  delete process.env.RAZORPAY_KEY_SECRET;
  expectEnvError(
    () => assertProductionServerEnv(),
    "Razorpay is enabled, but its required server configuration is incomplete",
  );
}

function testRazorpayEnabledCompletePasses(): void {
  baseProductionEnv({
    RAZORPAY_ENABLED: "true",
  });
  assert.doesNotThrow(() => assertProductionServerEnv());
  assert.equal(
    isRazorpayEnvAvailable({
      razorpayEnabled: true,
      razorpayKeyId: "rzp_test_key",
      razorpayKeySecret: "rzp_test_secret",
      razorpayWebhookSecret: "rzp_webhook_secret",
    }),
    true,
  );
}

function testInvalidRazorpayEnabledFailsSafely(): void {
  baseProductionEnv({
    RAZORPAY_ENABLED: "maybe",
  });
  expectEnvError(() => assertProductionServerEnv(), "Expected true or false");
}

function testCapabilityLinkedInDisabled(): void {
  const defaults = normalizeAuthenticationProviderSettings({});
  assert.deepEqual(
    resolvePublicAuthCapabilities(defaults, {
      googleConfigured: true,
      linkedinConfigured: false,
    }),
    { local: true, google: true, linkedin: false },
  );
}

function testDirectLinkedInStartBlockedWhileUnavailable(): void {
  assert.throws(
    () =>
      assertOAuthProviderCapability("linkedin", {
        local: true,
        google: true,
        linkedin: false,
      }),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 403 &&
      error.message === "LinkedIn login is currently unavailable.",
  );
}

snapshotEnv();
try {
  testParseBooleanEnv();
  testLocalPreviewUrlHelper();
  testRequireProductionPublicUrl();
  testProductionHttpsPasses();
  testProductionPublicHttpFails();
  testLocalHttpPreviewFlagFalseFails();
  testLocalHttpPreviewFlagTruePasses();
  testLoopbackPreviewVariantsPass();
  testNonLoopbackHttpWithPreviewFlagFails();
  testLinkedInDisabledMissingCredentialsPasses();
  testLinkedInEnabledMissingClientIdFails();
  testLinkedInEnabledMissingClientSecretFails();
  testLinkedInEnabledMissingCallbackFails();
  testLinkedInEnabledCompletePasses();
  testRazorpayDisabledMissingCredentialsPasses();
  testRazorpayEnabledMissingCredentialsFails();
  testRazorpayEnabledCompletePasses();
  testInvalidRazorpayEnabledFailsSafely();
  testCapabilityLinkedInDisabled();
  testDirectLinkedInStartBlockedWhileUnavailable();
  console.log("env validation tests passed");
} finally {
  restoreEnv();
}
