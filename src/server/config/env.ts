type ServerEnvOptions = {
  requireDatabase?: boolean;
  requireAuthSecrets?: boolean;
  requireEmail?: boolean;
};

export interface ServerEnv {
  appUrl: string;
  nodeEnv: string;
  isProduction: boolean;
  allowInsecureLocalPreview: boolean;
  linkedinOAuthEnabled: boolean;
  razorpayEnabled: boolean;
  mongodbUri?: string;
  mongodbDbName: string;
  sessionSecret?: string;
  cookieSecret?: string;
  csrfSecret?: string;
  tokenEncryptionKey?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleCallbackUrl?: string;
  linkedinClientId?: string;
  linkedinClientSecret?: string;
  linkedinCallbackUrl?: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
  cronSecret?: string;
  smtpHost?: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string;
  smtpPassword?: string;
  emailFromName: string;
  emailFromAddress: string;
  mediaStorageProvider: string;
  cloudinaryCloudName?: string;
  cloudinaryApiKey?: string;
  cloudinaryApiSecret?: string;
  otpExpiryMinutes: number;
  otpResendCooldownSeconds: number;
  otpMaxAttempts: number;
  authRateLimitWindowMinutes: number;
  authRateLimitMaxRequests: number;
}

export class EnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvError";
  }
}

let productionEnvValidated = false;

function getProcessEnv(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberEnv(name: string, fallback: number): number {
  const raw = getProcessEnv(name);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function booleanEnv(name: string, fallback: boolean): boolean {
  const raw = getProcessEnv(name);
  if (!raw) return fallback;
  return raw === "true" || raw === "1";
}

/** Strict true/false parser. Does not treat arbitrary strings as truthy. */
export function parseBooleanEnv(value: string | undefined, defaultValue = false): boolean {
  if (value === undefined || value === "") return defaultValue;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new EnvError("Expected true or false.");
}

function parseBooleanEnvVar(name: string, defaultValue = false): boolean {
  const raw = typeof process !== "undefined" ? process.env[name] : undefined;
  if (raw === undefined) return defaultValue;
  return parseBooleanEnv(raw.trim(), defaultValue);
}

function requireValue(name: string, value: string | undefined): string {
  if (!value) throw new EnvError(`Missing required server environment variable: ${name}`);
  return value;
}

function normalizePublicUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

function parseAbsoluteHttpUrl(name: string, value: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new EnvError(`${name} must be a valid absolute URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new EnvError(`${name} must use HTTP or HTTPS.`);
  }
  if (!parsed.hostname) {
    throw new EnvError(`${name} must be a valid absolute URL.`);
  }
  return parsed;
}

/**
 * Explicit local-preview opt-in only. Never inferred from NODE_ENV.
 * Permits HTTP solely for loopback hosts when ALLOW_INSECURE_LOCAL_PREVIEW=true.
 */
export function isAllowedLocalPreviewUrl(url: URL, allowInsecureLocalPreview: boolean): boolean {
  if (!allowInsecureLocalPreview) return false;
  if (url.protocol !== "http:") return false;
  // Node may report IPv6 loopback as "::1" or "[::1]" depending on version.
  return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
}

export function requireProductionPublicUrl(
  name: string,
  value: string | undefined,
  allowInsecureLocalPreview: boolean,
): string {
  const urlValue = requireValue(name, value);
  const parsed = parseAbsoluteHttpUrl(name, urlValue);
  if (parsed.protocol === "https:") return urlValue;
  if (isAllowedLocalPreviewUrl(parsed, allowInsecureLocalPreview)) return urlValue;
  throw new EnvError(`${name} must use HTTPS in production.`);
}

function assertLocalPreviewPublicUrlConsistency(
  appUrl: string,
  allowInsecureLocalPreview: boolean,
): void {
  if (!allowInsecureLocalPreview) return;
  const siteUrl = getProcessEnv("VITE_SITE_URL");
  if (!siteUrl || normalizePublicUrl(siteUrl) !== normalizePublicUrl(appUrl)) {
    throw new EnvError(
      "APP_URL and VITE_SITE_URL must match when ALLOW_INSECURE_LOCAL_PREVIEW is enabled.",
    );
  }
}

function assertLinkedInProductionConfig(env: ServerEnv): void {
  if (!env.linkedinOAuthEnabled) return;

  const missing: string[] = [];
  if (!env.linkedinClientId) missing.push("LINKEDIN_CLIENT_ID");
  if (!env.linkedinClientSecret) missing.push("LINKEDIN_CLIENT_SECRET");
  if (!env.linkedinCallbackUrl) missing.push("LINKEDIN_CALLBACK_URL");

  if (missing.length > 0) {
    throw new EnvError(
      `LinkedIn OAuth is enabled, but its required server configuration is incomplete. Missing: ${missing.join(", ")}.`,
    );
  }

  requireProductionPublicUrl(
    "LINKEDIN_CALLBACK_URL",
    env.linkedinCallbackUrl,
    env.allowInsecureLocalPreview,
  );
}

function assertRazorpayProductionConfig(env: ServerEnv): void {
  if (!env.razorpayEnabled) return;

  const missing: string[] = [];
  if (!env.razorpayKeyId) missing.push("RAZORPAY_KEY_ID");
  if (!env.razorpayKeySecret) missing.push("RAZORPAY_KEY_SECRET");
  if (!env.razorpayWebhookSecret) missing.push("RAZORPAY_WEBHOOK_SECRET");

  if (missing.length > 0) {
    throw new EnvError(
      `Razorpay is enabled, but its required server configuration is incomplete. Missing: ${missing.join(", ")}.`,
    );
  }
}

export function isLinkedInEnvConfigured(
  env: Pick<ServerEnv, "linkedinClientId" | "linkedinClientSecret" | "linkedinCallbackUrl">,
): boolean {
  return Boolean(env.linkedinClientId && env.linkedinClientSecret && env.linkedinCallbackUrl);
}

export function isLinkedInEnvAvailable(
  env: Pick<
    ServerEnv,
    "linkedinOAuthEnabled" | "linkedinClientId" | "linkedinClientSecret" | "linkedinCallbackUrl"
  >,
): boolean {
  return env.linkedinOAuthEnabled && isLinkedInEnvConfigured(env);
}

export function isRazorpayEnvConfigured(
  env: Pick<ServerEnv, "razorpayKeyId" | "razorpayKeySecret" | "razorpayWebhookSecret">,
): boolean {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret && env.razorpayWebhookSecret);
}

export function isRazorpayEnvAvailable(
  env: Pick<
    ServerEnv,
    "razorpayEnabled" | "razorpayKeyId" | "razorpayKeySecret" | "razorpayWebhookSecret"
  >,
): env is {
  razorpayEnabled: true;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
} {
  return env.razorpayEnabled && isRazorpayEnvConfigured(env);
}

export function getServerEnv(options: ServerEnvOptions = {}): ServerEnv {
  const nodeEnv = getProcessEnv("NODE_ENV") ?? "development";
  const env: ServerEnv = {
    appUrl: (getProcessEnv("APP_URL") ?? "http://localhost:3000").replace(/\/+$/, ""),
    nodeEnv,
    isProduction: nodeEnv === "production",
    allowInsecureLocalPreview: parseBooleanEnvVar("ALLOW_INSECURE_LOCAL_PREVIEW", false),
    linkedinOAuthEnabled: parseBooleanEnvVar("LINKEDIN_OAUTH_ENABLED", false),
    razorpayEnabled: parseBooleanEnvVar("RAZORPAY_ENABLED", false),
    mongodbUri: getProcessEnv("MONGODB_URI"),
    mongodbDbName: getProcessEnv("MONGODB_DB_NAME") ?? "growavro",
    sessionSecret: getProcessEnv("SESSION_SECRET"),
    cookieSecret: getProcessEnv("COOKIE_SECRET"),
    csrfSecret: getProcessEnv("CSRF_SECRET"),
    tokenEncryptionKey: getProcessEnv("TOKEN_ENCRYPTION_KEY"),
    googleClientId: getProcessEnv("GOOGLE_CLIENT_ID"),
    googleClientSecret: getProcessEnv("GOOGLE_CLIENT_SECRET"),
    googleCallbackUrl: getProcessEnv("GOOGLE_CALLBACK_URL"),
    linkedinClientId: getProcessEnv("LINKEDIN_CLIENT_ID"),
    linkedinClientSecret: getProcessEnv("LINKEDIN_CLIENT_SECRET"),
    linkedinCallbackUrl: getProcessEnv("LINKEDIN_CALLBACK_URL"),
    razorpayKeyId: getProcessEnv("RAZORPAY_KEY_ID"),
    razorpayKeySecret: getProcessEnv("RAZORPAY_KEY_SECRET"),
    razorpayWebhookSecret: getProcessEnv("RAZORPAY_WEBHOOK_SECRET"),
    cronSecret: getProcessEnv("CRON_SECRET"),
    smtpHost: getProcessEnv("SMTP_HOST"),
    smtpPort: numberEnv("SMTP_PORT", 587),
    smtpSecure: booleanEnv("SMTP_SECURE", false),
    smtpUser: getProcessEnv("SMTP_USER"),
    smtpPassword: getProcessEnv("SMTP_PASSWORD"),
    emailFromName: getProcessEnv("EMAIL_FROM_NAME") ?? "Growavro",
    emailFromAddress: getProcessEnv("EMAIL_FROM_ADDRESS") ?? "no-reply@growavro.com",
    mediaStorageProvider: getProcessEnv("MEDIA_STORAGE_PROVIDER") ?? "local",
    cloudinaryCloudName: getProcessEnv("CLOUDINARY_CLOUD_NAME"),
    cloudinaryApiKey: getProcessEnv("CLOUDINARY_API_KEY"),
    cloudinaryApiSecret: getProcessEnv("CLOUDINARY_API_SECRET"),
    otpExpiryMinutes: numberEnv("OTP_EXPIRY_MINUTES", 10),
    otpResendCooldownSeconds: numberEnv("OTP_RESEND_COOLDOWN_SECONDS", 60),
    otpMaxAttempts: numberEnv("OTP_MAX_ATTEMPTS", 5),
    authRateLimitWindowMinutes: numberEnv("AUTH_RATE_LIMIT_WINDOW_MINUTES", 15),
    authRateLimitMaxRequests: numberEnv("AUTH_RATE_LIMIT_MAX_REQUESTS", 20),
  };

  if (options.requireDatabase) requireValue("MONGODB_URI", env.mongodbUri);
  if (options.requireAuthSecrets) {
    requireValue("SESSION_SECRET", env.sessionSecret);
    requireValue("COOKIE_SECRET", env.cookieSecret);
    requireValue("CSRF_SECRET", env.csrfSecret);
  }
  if (options.requireEmail) {
    requireValue("SMTP_HOST", env.smtpHost);
    requireValue("SMTP_USER", env.smtpUser);
    requireValue("SMTP_PASSWORD", env.smtpPassword);
  }

  return env;
}

export function assertProductionServerEnv(): void {
  if (productionEnvValidated) return;

  const env = getServerEnv();
  if (!env.isProduction) {
    productionEnvValidated = true;
    return;
  }

  const appUrl = requireProductionPublicUrl(
    "APP_URL",
    getProcessEnv("APP_URL"),
    env.allowInsecureLocalPreview,
  );
  assertLocalPreviewPublicUrlConsistency(appUrl, env.allowInsecureLocalPreview);

  requireValue("MONGODB_URI", env.mongodbUri);
  requireValue("MONGODB_DB_NAME", getProcessEnv("MONGODB_DB_NAME"));
  requireValue("SESSION_SECRET", env.sessionSecret);
  requireValue("COOKIE_SECRET", env.cookieSecret);
  requireValue("CSRF_SECRET", env.csrfSecret);
  requireValue("TOKEN_ENCRYPTION_KEY", env.tokenEncryptionKey);
  requireValue("SMTP_HOST", env.smtpHost);
  requireValue("SMTP_USER", env.smtpUser);
  requireValue("SMTP_PASSWORD", env.smtpPassword);
  requireValue("EMAIL_FROM_ADDRESS", getProcessEnv("EMAIL_FROM_ADDRESS"));
  requireValue("GOOGLE_CLIENT_ID", env.googleClientId);
  requireValue("GOOGLE_CLIENT_SECRET", env.googleClientSecret);
  requireProductionPublicUrl(
    "GOOGLE_CALLBACK_URL",
    env.googleCallbackUrl,
    env.allowInsecureLocalPreview,
  );
  assertLinkedInProductionConfig(env);
  assertRazorpayProductionConfig(env);
  requireValue("CRON_SECRET", env.cronSecret);

  if (env.mediaStorageProvider.toLowerCase() !== "cloudinary") {
    throw new EnvError("MEDIA_STORAGE_PROVIDER must be cloudinary in production.");
  }
  requireValue("CLOUDINARY_CLOUD_NAME", env.cloudinaryCloudName);
  requireValue("CLOUDINARY_API_KEY", env.cloudinaryApiKey);
  requireValue("CLOUDINARY_API_SECRET", env.cloudinaryApiSecret);
  productionEnvValidated = true;
}

/** Test-only: clear the production validation memo so cases can re-run. */
export function resetProductionEnvValidationForTests(): void {
  productionEnvValidated = false;
}

export function redactMongoUri(uri: string | undefined): string {
  if (!uri) return "(missing)";
  try {
    const parsed = new URL(uri);
    if (parsed.username || parsed.password) {
      parsed.username = "***";
      parsed.password = "***";
    }
    return parsed.toString();
  } catch {
    return uri.replace(/\/\/([^:@/]+):([^@/]+)@/, "//***:***@");
  }
}
