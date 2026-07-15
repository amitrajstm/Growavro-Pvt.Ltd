import fs from "node:fs";
import path from "node:path";

type Check = {
  name: string;
  ok: boolean;
  detail: string;
};

const localMarkers = [
  "your-production-domain.com",
  "staging.your-production-domain.com",
  "localhost",
  "127.0.0.1",
  "growavro_e2e",
  "e2e-admin@growavro.test",
  "E2E_CLIENT_EMAIL",
  "E2E_ADMIN_PASSWORD",
];

const publicPaths = [
  "/",
  "/services",
  "/projects",
  "/industries",
  "/solutions",
  "/about",
  "/blog",
  "/contact",
  "/get-quote",
  "/privacy-policy",
  "/terms-and-conditions",
  "/cookie-policy",
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
];

function loadDotEnv(): void {
  const file = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(file)) return;

  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!key || process.env[key] !== undefined) continue;
    process.env[key] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
}

function env(name: string): string | undefined {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function argValue(name: string): string | undefined {
  const prefix = `${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
}

function safeOrigin(value: string | undefined): string {
  if (!value) return "(missing)";
  try {
    const url = new URL(value);
    return url.origin;
  } catch {
    return "(unparseable)";
  }
}

function isLocalUrl(value: string): boolean {
  const url = new URL(value);
  return (
    url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname.endsWith(".local")
  );
}

function containsUnsafeText(text: string): string[] {
  return localMarkers.filter((marker) => text.includes(marker));
}

function hasHeader(headers: Headers, name: string): boolean {
  return Boolean(headers.get(name));
}

async function getText(
  url: URL,
  headers?: HeadersInit,
): Promise<{ response: Response; text: string }> {
  const response = await fetch(url, { headers, redirect: "manual" });
  const text = await response.text();
  return { response, text };
}

loadDotEnv();

const requireLive = process.argv.includes("--require-live");
const baseUrl =
  argValue("--base-url") ?? env("E2E_BASE_URL") ?? env("PLAYWRIGHT_BASE_URL") ?? env("APP_URL");
const deploymentSecret = env("E2E_DEPLOYMENT_SECRET") ?? env("CRON_SECRET");
const checks: Check[] = [];

console.log("Growavro Phase 3C launch audit");
console.log(`BaseOrigin: ${safeOrigin(baseUrl)}`);
console.log(`DetailedHealthSecret: ${deploymentSecret ? "configured" : "missing"}`);

if (!baseUrl) {
  checks.push({ name: "base-url", ok: false, detail: "missing" });
} else {
  let parsed: URL | undefined;
  try {
    parsed = new URL(baseUrl);
    checks.push({
      name: "base-url-https",
      ok: parsed.protocol === "https:" || process.env.ALLOW_LOCAL_LAUNCH_AUDIT === "true",
      detail: parsed.protocol === "https:" ? "https" : "non-https allowed only for local audit",
    });
    checks.push({
      name: "base-url-not-local",
      ok: !isLocalUrl(baseUrl) || process.env.ALLOW_LOCAL_LAUNCH_AUDIT === "true",
      detail: isLocalUrl(baseUrl) ? "local" : "remote",
    });
  } catch {
    checks.push({ name: "base-url-parse", ok: false, detail: "unparseable" });
  }

  if (parsed) {
    try {
      const { response, text } = await getText(new URL("/api/health", parsed));
      checks.push({
        name: "public-health",
        ok: response.ok,
        detail: `status ${response.status}`,
      });
      checks.push({
        name: "public-health-secret-safe",
        ok: !/mongodb(\+srv)?:\/\/|smtp_password|razorpay_key_secret|cloudinary_api_secret/i.test(
          text,
        ),
        detail: "no obvious secret tokens",
      });
    } catch (error) {
      checks.push({
        name: "public-health",
        ok: false,
        detail: error instanceof Error ? error.name : "fetch failed",
      });
    }

    try {
      const { response, text } = await getText(new URL("/", parsed));
      const markers = containsUnsafeText(text);
      checks.push({ name: "homepage", ok: response.ok, detail: `status ${response.status}` });
      checks.push({
        name: "homepage-no-local-markers",
        ok: markers.length === 0,
        detail: markers.length ? markers.join(",") : "clean",
      });
      checks.push({
        name: "security-headers",
        ok:
          hasHeader(response.headers, "content-security-policy") &&
          hasHeader(response.headers, "x-content-type-options") &&
          hasHeader(response.headers, "referrer-policy") &&
          hasHeader(response.headers, "permissions-policy"),
        detail: "CSP/XCTO/referrer/permissions",
      });
      checks.push({
        name: "hsts",
        ok:
          parsed.protocol !== "https:" || hasHeader(response.headers, "strict-transport-security"),
        detail: parsed.protocol === "https:" ? "required on HTTPS" : "not required for local audit",
      });
    } catch (error) {
      checks.push({
        name: "homepage",
        ok: false,
        detail: error instanceof Error ? error.name : "fetch failed",
      });
    }

    for (const route of publicPaths) {
      try {
        const { response, text } = await getText(new URL(route, parsed));
        const markers = containsUnsafeText(text);
        checks.push({
          name: `public-route ${route}`,
          ok: response.status >= 200 && response.status < 400 && markers.length === 0,
          detail: markers.length
            ? `status ${response.status}; markers ${markers.join(",")}`
            : `status ${response.status}`,
        });
      } catch (error) {
        checks.push({
          name: `public-route ${route}`,
          ok: false,
          detail: error instanceof Error ? error.name : "fetch failed",
        });
      }
    }

    for (const route of [
      "/api/health/database",
      "/api/health/email",
      "/api/health/media",
      "/api/health/payment",
    ]) {
      try {
        const unauthorized = await fetch(new URL(route, parsed));
        checks.push({
          name: `detailed-health-unauthorized ${route}`,
          ok: unauthorized.status === 401 || unauthorized.status === 403,
          detail: `status ${unauthorized.status}`,
        });

        if (!deploymentSecret) {
          checks.push({
            name: `detailed-health-authorized ${route}`,
            ok: false,
            detail: "missing deployment secret",
          });
          continue;
        }

        const { response, text } = await getText(new URL(route, parsed), {
          authorization: `Bearer ${deploymentSecret}`,
        });
        checks.push({
          name: `detailed-health-authorized ${route}`,
          ok:
            response.ok &&
            !/mongodb(\+srv)?:\/\/|smtp_password|razorpay_key_secret|cloudinary_api_secret/i.test(
              text,
            ),
          detail: `status ${response.status}`,
        });
      } catch (error) {
        checks.push({
          name: `detailed-health ${route}`,
          ok: false,
          detail: error instanceof Error ? error.name : "fetch failed",
        });
      }
    }
  }
}

for (const check of checks) {
  console.log(`${check.ok ? "OK" : "FAIL"} ${check.name}: ${check.detail}`);
}

if (requireLive && checks.some((check) => !check.ok)) {
  process.exitCode = 1;
}
