import { CSRF_COOKIE, csrfCookie, getCookie } from "@/server/http/cookies";
import { ApiError } from "@/server/http/errors";
import { randomToken, safeEqual } from "@/server/utils/crypto";

export function createCsrfResponse(): Response {
  const token = randomToken(24);
  return Response.json(
    { success: true, data: { csrfToken: token } },
    { headers: { "Set-Cookie": csrfCookie(token), "Cache-Control": "no-store" } },
  );
}

export function assertCsrf(request: Request): void {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase())) return;
  const cookie = getCookie(request, CSRF_COOKIE);
  const header = request.headers.get("x-csrf-token");
  if (!cookie || !header || !safeEqual(cookie, header)) {
    throw new ApiError(403, "FORBIDDEN", "Security check failed. Refresh the page and try again.");
  }
}
