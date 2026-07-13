type ServerEnvOptions = {
  requireDatabase?: boolean;
  requireAuthSecrets?: boolean;
  requireEmail?: boolean;
};

export interface ServerEnv {
  appUrl: string;
  nodeEnv: string;
  isProduction: boolean;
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
  smtpHost?: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string;
  smtpPassword?: string;
  emailFromName: string;
  emailFromAddress: string;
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

function requireValue(name: string, value: string | undefined): string {
  if (!value) throw new EnvError(`Missing required server environment variable: ${name}`);
  return value;
}

export function getServerEnv(options: ServerEnvOptions = {}): ServerEnv {
  const nodeEnv = getProcessEnv("NODE_ENV") ?? "development";
  const env: ServerEnv = {
    appUrl: (getProcessEnv("APP_URL") ?? "http://localhost:3000").replace(/\/+$/, ""),
    nodeEnv,
    isProduction: nodeEnv === "production",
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
    smtpHost: getProcessEnv("SMTP_HOST"),
    smtpPort: numberEnv("SMTP_PORT", 587),
    smtpSecure: booleanEnv("SMTP_SECURE", false),
    smtpUser: getProcessEnv("SMTP_USER"),
    smtpPassword: getProcessEnv("SMTP_PASSWORD"),
    emailFromName: getProcessEnv("EMAIL_FROM_NAME") ?? "Growavro",
    emailFromAddress: getProcessEnv("EMAIL_FROM_ADDRESS") ?? "no-reply@growavro.com",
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
