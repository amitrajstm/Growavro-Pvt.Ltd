import { getServerEnv } from "@/server/config/env";

export const SESSION_COOKIE = "growavro_session";
export const CSRF_COOKIE = "growavro_csrf";
export const OAUTH_STATE_COOKIE_PREFIX = "growavro_oauth_state_";

type SameSite = "Strict" | "Lax" | "None";

interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: SameSite;
  path?: string;
  maxAge?: number;
  expires?: Date;
}

export function parseCookies(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (!name) continue;
    cookies.set(name, decodeURIComponent(rest.join("=")));
  }
  return cookies;
}

export function getCookie(request: Request, name: string): string | undefined {
  return parseCookies(request.headers.get("cookie")).get(name);
}

export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const segments = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge !== undefined) segments.push(`Max-Age=${options.maxAge}`);
  if (options.expires) segments.push(`Expires=${options.expires.toUTCString()}`);
  segments.push(`Path=${options.path ?? "/"}`);
  if (options.httpOnly) segments.push("HttpOnly");
  if (options.secure) segments.push("Secure");
  segments.push(`SameSite=${options.sameSite ?? "Lax"}`);
  return segments.join("; ");
}

export function sessionCookie(value: string, expires: Date): string {
  const env = getServerEnv();
  return serializeCookie(SESSION_COOKIE, value, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "Lax",
    path: "/",
    expires,
  });
}

export function clearSessionCookie(): string {
  const env = getServerEnv();
  return serializeCookie(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "Lax",
    path: "/",
    maxAge: 0,
  });
}

export function csrfCookie(value: string): string {
  const env = getServerEnv();
  return serializeCookie(CSRF_COOKIE, value, {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export function oauthStateCookie(provider: string, value: string, maxAge = 600): string {
  const env = getServerEnv();
  return serializeCookie(`${OAUTH_STATE_COOKIE_PREFIX}${provider}`, value, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "Lax",
    path: "/",
    maxAge,
  });
}

export function clearOauthStateCookie(provider: string): string {
  const env = getServerEnv();
  return serializeCookie(`${OAUTH_STATE_COOKIE_PREFIX}${provider}`, "", {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "Lax",
    path: "/",
    maxAge: 0,
  });
}
