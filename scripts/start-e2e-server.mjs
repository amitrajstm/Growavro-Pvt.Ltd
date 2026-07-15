import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function loadDotEnv() {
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

function assertSafeE2ERuntime() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to start the E2E server with NODE_ENV=production.");
  }

  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("E2E server requires MONGODB_DB_NAME to contain e2e or test.");
  }
}

loadDotEnv();
assertSafeE2ERuntime();

process.env.PORT = process.env.PLAYWRIGHT_PORT ?? process.env.PORT ?? "4173";
process.env.HOST = process.env.PLAYWRIGHT_HOST ?? process.env.HOST ?? "127.0.0.1";

const serverEntry = path.resolve(process.cwd(), ".output/server/index.mjs");
if (!fs.existsSync(serverEntry)) {
  throw new Error("Missing .output/server/index.mjs. Run npm run build before starting E2E.");
}

await import(pathToFileURL(serverEntry).href);
