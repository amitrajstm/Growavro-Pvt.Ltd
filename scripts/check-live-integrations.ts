import fs from "node:fs";
import path from "node:path";

type Check = {
  provider: string;
  configured: boolean;
  detail: string;
};

const requireLive = process.argv.includes("--require-live");
const scanOutput = process.argv.includes("--scan-output");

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

function host(value: string | undefined): string {
  if (!value) return "(missing)";
  try {
    return new URL(value).host || "(missing)";
  } catch {
    return "(unparseable)";
  }
}

function mongoHost(value: string | undefined): string {
  if (!value) return "(missing)";
  try {
    const parsed = new URL(value);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "(unparseable)";
  }
}

function all(...names: string[]): boolean {
  return names.every((name) => Boolean(env(name)));
}

function checkOutputForLocalTokens(): string[] {
  const outputDir = path.resolve(process.cwd(), ".output");
  if (!fs.existsSync(outputDir)) return [];
  const needles = ["localhost", "127.0.0.1", "growavro_e2e", "E2E_ADMIN", "E2E_CLIENT"];
  const matches: string[] = [];

  function visit(filePath: string) {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(filePath)) visit(path.join(filePath, child));
      return;
    }
    if (stat.size > 2_000_000) return;
    const text = fs.readFileSync(filePath, "utf8");
    for (const needle of needles) {
      if (text.includes(needle)) {
        matches.push(`${path.relative(process.cwd(), filePath)}:${needle}`);
      }
    }
  }

  visit(outputDir);
  return matches;
}

loadDotEnv();

const appUrl = env("APP_URL");
const checks: Check[] = [
  {
    provider: "Application URL",
    configured: Boolean(
      appUrl?.startsWith("https://") && !appUrl.includes("your-production-domain"),
    ),
    detail: host(appUrl),
  },
  {
    provider: "MongoDB",
    configured: all("MONGODB_URI", "MONGODB_DB_NAME"),
    detail: `${mongoHost(env("MONGODB_URI"))} / ${env("MONGODB_DB_NAME") ?? "(missing)"}`,
  },
  {
    provider: "Auth secrets",
    configured: all("SESSION_SECRET", "COOKIE_SECRET", "CSRF_SECRET", "TOKEN_ENCRYPTION_KEY"),
    detail: "server-only variables",
  },
  {
    provider: "SMTP",
    configured: all("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM_ADDRESS"),
    detail: host(`smtp://${env("SMTP_HOST") ?? ""}`),
  },
  {
    provider: "Google OAuth",
    configured: all("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL"),
    detail: host(env("GOOGLE_CALLBACK_URL")),
  },
  {
    provider: "LinkedIn OAuth",
    configured: all("LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_CALLBACK_URL"),
    detail: host(env("LINKEDIN_CALLBACK_URL")),
  },
  {
    provider: "Cloudinary",
    configured:
      env("MEDIA_STORAGE_PROVIDER") === "cloudinary" &&
      all("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"),
    detail: env("CLOUDINARY_CLOUD_NAME") ? `cloud:${env("CLOUDINARY_CLOUD_NAME")}` : "(missing)",
  },
  {
    provider: "Razorpay",
    configured: all("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"),
    detail: env("RAZORPAY_KEY_ID")?.startsWith("rzp_test_")
      ? "test mode"
      : env("RAZORPAY_KEY_ID")?.startsWith("rzp_live_")
        ? "live mode"
        : "(missing or unknown mode)",
  },
  {
    provider: "Cron",
    configured: all("CRON_SECRET"),
    detail: "authorization header supported",
  },
];

console.log("Growavro live integration configuration audit");
for (const check of checks) {
  console.log(`${check.configured ? "OK" : "MISSING"} ${check.provider}: ${check.detail}`);
}

if (scanOutput) {
  const matches = checkOutputForLocalTokens();
  if (matches.length) {
    console.log("OUTPUT_SCAN_MATCHES");
    for (const match of matches.slice(0, 50)) console.log(match);
    if (matches.length > 50) console.log(`...${matches.length - 50} additional matches`);
  } else {
    console.log("OUTPUT_SCAN_CLEAN");
  }
}

if (requireLive && checks.some((check) => !check.configured)) {
  process.exitCode = 1;
}
