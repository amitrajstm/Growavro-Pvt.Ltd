import { randomBytes } from "node:crypto";

export interface CspOptions {
  nonce: string;
  appUrl: URL;
  googleEnabled: boolean;
  linkedinEnabled: boolean;
  razorpayEnabled: boolean;
}

export interface SecurityHeaderOptions extends CspOptions {
  isProduction: boolean;
}

const CSP_NONCE_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function createCspNonce(): string {
  return randomBytes(16).toString("base64");
}

export function assertValidCspNonce(nonce: string): void {
  if (!nonce || !CSP_NONCE_PATTERN.test(nonce)) {
    throw new Error("CSP nonce must be a non-empty base64 value.");
  }
}

export function buildContentSecurityPolicy(options: CspOptions): string {
  assertValidCspNonce(options.nonce);

  const scriptSources = ["'self'", `'nonce-${options.nonce}'`];
  if (options.razorpayEnabled) scriptSources.push("https://checkout.razorpay.com");

  const connectSources = ["'self'", options.appUrl.origin];
  if (options.googleEnabled) connectSources.push("https://accounts.google.com");
  if (options.linkedinEnabled) connectSources.push("https://www.linkedin.com");
  if (options.razorpayEnabled) connectSources.push("https://api.razorpay.com");

  const frameSources = ["'self'"];
  if (options.razorpayEnabled) {
    frameSources.push("https://api.razorpay.com", "https://checkout.razorpay.com");
  }

  const directives = [
    ["default-src", ["'self'"]],
    ["script-src", unique(scriptSources)],
    ["style-src", ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"]],
    ["font-src", ["'self'", "https://fonts.gstatic.com", "data:"]],
    ["img-src", ["'self'", "data:", "blob:", "https:"]],
    ["connect-src", unique(connectSources)],
    ["frame-src", unique(frameSources)],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'self'"]],
  ] satisfies Array<[string, string[]]>;

  return directives.map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}

export function buildSecurityHeaders(options: SecurityHeaderOptions): Headers {
  const headers = new Headers();
  headers.set("Content-Security-Policy", buildContentSecurityPolicy(options));
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(self)");
  headers.set("X-Frame-Options", "SAMEORIGIN");

  if (options.isProduction && options.appUrl.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }

  return headers;
}

export function applySecurityHeaders(headers: Headers, options: SecurityHeaderOptions): void {
  const securityHeaders = buildSecurityHeaders(options);
  for (const [name, value] of securityHeaders) {
    headers.set(name, value);
  }
}
