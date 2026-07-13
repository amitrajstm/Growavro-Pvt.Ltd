import crypto from "node:crypto";
import { getServerEnv } from "@/server/config/env";

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hmac(value: string, purpose: string): string {
  const env = getServerEnv({ requireAuthSecrets: true });
  return crypto
    .createHmac("sha256", env.sessionSecret!)
    .update(`${purpose}:${value}`)
    .digest("hex");
}

export function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function safeRedirectPath(input: string | undefined | null, fallback = "/"): string {
  if (!input) return fallback;
  try {
    const decoded = decodeURIComponent(input);
    if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
    const parsed = new URL(decoded, "http://growavro.local");
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
