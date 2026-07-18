import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  assertProductionServerEnv,
  getServerEnv,
  isLinkedInEnvAvailable,
  isRazorpayEnvAvailable,
} from "./server/config/env";
import { applySecurityHeaders, createCspNonce } from "./server/security/headers";

type ServerEntry = {
  fetch: (
    request: Request,
    opts?: { context?: { nonce?: string } },
  ) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function isGoogleEnvAvailable(env: ReturnType<typeof getServerEnv>): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret && env.googleCallbackUrl);
}

function withSecurityHeaders(response: Response, nonce: string): Response {
  const env = getServerEnv();
  const headers = new Headers(response.headers);
  applySecurityHeaders(headers, {
    nonce,
    appUrl: new URL(env.appUrl),
    googleEnabled: isGoogleEnvAvailable(env),
    linkedinEnabled: isLinkedInEnvAvailable(env),
    razorpayEnabled: isRazorpayEnvAvailable(env),
    isProduction: env.isProduction,
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request) {
    const nonce = createCspNonce();
    try {
      assertProductionServerEnv();
      const handler = await getServerEntry();
      const response = await handler.fetch(request, { context: { nonce } });
      return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response), nonce);
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
        nonce,
      );
    }
  },
};
