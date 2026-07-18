const INTERNAL_ORIGIN = "http://growavro.local";
const AUTH_REDIRECT_PATHS = new Set([
  "/login",
  "/signup",
  "/verify-email",
  "/admin/login",
  "/client/login",
]);

function hasControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127;
  });
}

export function normalizeInternalRedirect(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const input = value.trim();
  if (!input) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    return null;
  }

  if (decoded !== input && /%[0-9a-f]{2}/i.test(decoded)) return null;
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.startsWith("/\\")) {
    return null;
  }
  if (hasControlCharacter(decoded)) return null;
  if (/(^|[/?#])(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(decoded.slice(1))) return null;

  try {
    const parsed = new URL(decoded, INTERNAL_ORIGIN);
    if (parsed.origin !== INTERNAL_ORIGIN) return null;
    if (AUTH_REDIRECT_PATHS.has(parsed.pathname) && parsed.searchParams.has("redirect")) {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function safeRedirectPath(value: unknown, fallback = "/"): string {
  return normalizeInternalRedirect(value) ?? fallback;
}
