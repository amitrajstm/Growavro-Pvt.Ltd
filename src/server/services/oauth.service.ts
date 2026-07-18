import crypto from "node:crypto";
import { getServerEnv } from "@/server/config/env";
import {
  clearOauthStateCookie,
  getCookie,
  oauthStateCookie,
  OAUTH_STATE_COOKIE_PREFIX,
} from "@/server/http/cookies";
import { ApiError } from "@/server/http/errors";
import { createSessionCookie } from "@/server/services/session.service";
import { findOrCreateOAuthUser } from "./auth.service";
import {
  assertOAuthProviderAvailable,
  type OAuthProvider,
} from "@/server/services/auth-providers.service";
import { randomToken, safeRedirectPath } from "@/server/utils/crypto";

interface StoredOAuthState {
  state: string;
  verifier: string;
  redirect: string;
}

interface OAuthProfile {
  providerAccountId: string;
  email?: string;
  emailVerified: boolean;
  name: string;
  avatarUrl?: string;
}

function base64UrlJson(value: StoredOAuthState): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function parseBase64UrlJson(value: string | undefined): StoredOAuthState | null {
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as StoredOAuthState;
  } catch {
    return null;
  }
}

function pkceChallenge(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

function providerConfig(provider: OAuthProvider) {
  const env = getServerEnv({ requireAuthSecrets: true });
  if (provider === "google") {
    return {
      clientId: env.googleClientId,
      clientSecret: env.googleClientSecret,
      callbackUrl: env.googleCallbackUrl,
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      userInfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
      scope: "openid email profile",
    };
  }
  return {
    clientId: env.linkedinClientId,
    clientSecret: env.linkedinClientSecret,
    callbackUrl: env.linkedinCallbackUrl,
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    userInfoUrl: "https://api.linkedin.com/v2/userinfo",
    scope: "openid profile email",
  };
}

export async function createOAuthStartResponse(
  provider: OAuthProvider,
  redirect?: string,
): Promise<Response> {
  await assertOAuthProviderAvailable(provider);
  const config = providerConfig(provider);
  if (!config.clientId || !config.clientSecret || !config.callbackUrl) {
    throw new ApiError(403, "FORBIDDEN", `${provider} login is currently unavailable.`);
  }

  const state = randomToken(32);
  const verifier = randomToken(48);
  const stored = base64UrlJson({ state, verifier, redirect: safeRedirectPath(redirect, "/") });
  const url = new URL(config.authUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.callbackUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.scope);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", pkceChallenge(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  if (provider === "google") url.searchParams.set("prompt", "select_account");

  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Set-Cookie": oauthStateCookie(provider, stored),
    },
  });
}

async function exchangeCode(provider: OAuthProvider, code: string, verifier: string) {
  const config = providerConfig(provider);
  if (!config.clientId || !config.clientSecret || !config.callbackUrl) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", `${provider} OAuth is not configured.`);
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.callbackUrl,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code_verifier: verifier,
  });

  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new ApiError(401, "UNAUTHORIZED", "OAuth sign-in failed.");
  return (await response.json()) as { access_token?: string };
}

async function fetchProfile(provider: OAuthProvider, accessToken: string): Promise<OAuthProfile> {
  const config = providerConfig(provider);
  const response = await fetch(config.userInfoUrl, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new ApiError(401, "UNAUTHORIZED", "OAuth profile lookup failed.");
  const data = (await response.json()) as Record<string, unknown>;
  const email = typeof data.email === "string" ? data.email : undefined;
  return {
    providerAccountId: String(data.sub ?? data.id ?? ""),
    email,
    emailVerified: data.email_verified === true || provider === "linkedin",
    name: String(data.name ?? data.localizedFirstName ?? "Growavro User"),
    avatarUrl: typeof data.picture === "string" ? data.picture : undefined,
  };
}

export async function completeOAuthCallback(
  provider: OAuthProvider,
  request: Request,
): Promise<Response> {
  await assertOAuthProviderAvailable(provider);
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  if (error) throw new ApiError(401, "UNAUTHORIZED", "OAuth sign-in was cancelled or failed.");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stored = parseBase64UrlJson(getCookie(request, `${OAUTH_STATE_COOKIE_PREFIX}${provider}`));
  if (!code || !state || !stored || stored.state !== state) {
    throw new ApiError(401, "UNAUTHORIZED", "OAuth state validation failed.");
  }

  const token = await exchangeCode(provider, code, stored.verifier);
  if (!token.access_token) throw new ApiError(401, "UNAUTHORIZED", "OAuth sign-in failed.");
  const profile = await fetchProfile(provider, token.access_token);
  if (!profile.providerAccountId || !profile.email) {
    throw new ApiError(422, "VALIDATION_ERROR", "OAuth provider did not return a usable email.");
  }

  const user = await findOrCreateOAuthUser({
    provider,
    providerAccountId: profile.providerAccountId,
    email: profile.email,
    emailVerified: profile.emailVerified,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
  });
  const session = await createSessionCookie(request, user, true);
  const response = new Response(null, {
    status: 302,
    headers: { Location: stored.redirect },
  });
  response.headers.append("Set-Cookie", session.cookie);
  response.headers.append("Set-Cookie", clearOauthStateCookie(provider));
  return response;
}
