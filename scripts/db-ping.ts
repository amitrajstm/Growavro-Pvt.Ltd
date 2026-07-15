import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

type PingFailureCategory =
  | "DNS_SRV_RESOLUTION_FAILURE"
  | "DNS_RESOLUTION_FAILURE"
  | "TCP_CONNECTION_REFUSED"
  | "TCP_CONNECTION_TIMEOUT"
  | "AUTHENTICATION_FAILURE"
  | "TLS_FAILURE"
  | "SERVER_SELECTION_TIMEOUT"
  | "MONGODB_ERROR"
  | "UNKNOWN_ERROR";

function loadDotEnv(): void {
  const file = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(file)) return;

  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;

    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!key || process.env[key] !== undefined) continue;
    process.env[key] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
}

function mongoHost(uri: string | undefined): string {
  if (!uri) return "(missing)";
  try {
    const parsed = new URL(uri);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "(unparseable)";
  }
}

function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown MongoDB ping failure.";
}

function categorize(error: unknown): PingFailureCategory {
  const code = errorCode(error);
  const message = errorMessage(error);

  if (message.includes("querySrv")) return "DNS_SRV_RESOLUTION_FAILURE";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "DNS_RESOLUTION_FAILURE";
  if (code === "ECONNREFUSED") return "TCP_CONNECTION_REFUSED";
  if (code === "ETIMEDOUT" || code === "ETIMEOUT") return "TCP_CONNECTION_TIMEOUT";
  if (/auth|credential|bad auth/i.test(message)) return "AUTHENTICATION_FAILURE";
  if (/tls|ssl|certificate/i.test(message)) return "TLS_FAILURE";
  if (/server selection timed out/i.test(message)) return "SERVER_SELECTION_TIMEOUT";
  if (error instanceof Error && error.name) return "MONGODB_ERROR";
  return "UNKNOWN_ERROR";
}

loadDotEnv();

const started = performance.now();
const quiet = process.argv.includes("--quiet");
const { getServerEnv } = await import("@/server/config/env");
const { connectMongo } = await import("@/server/db/mongodb");
const mongoose = await import("mongoose");
const env = getServerEnv({ requireDatabase: true });
const host = mongoHost(env.mongodbUri);

const originalConsoleError = console.error;
if (quiet) console.error = () => undefined;

try {
  const connection = await connectMongo();
  await connection.connection.db?.admin().ping();
  const durationMs = Math.round(performance.now() - started);
  console.error = originalConsoleError;
  console.log(`MongoDB ping succeeded`);
  console.log(`Database: ${env.mongodbDbName}`);
  console.log(`Host: ${host}`);
  console.log(`DurationMs: ${durationMs}`);
} catch (error) {
  const durationMs = Math.round(performance.now() - started);
  console.error = originalConsoleError;
  console.error(`MongoDB ping failed`);
  console.error(`Database: ${env.mongodbDbName}`);
  console.error(`Host: ${host}`);
  console.error(`DurationMs: ${durationMs}`);
  console.error(`Category: ${categorize(error)}`);
  console.error(`Code: ${errorCode(error) ?? "n/a"}`);
  console.error(`Message: ${errorMessage(error)}`);
  process.exitCode = 1;
} finally {
  await mongoose.default.disconnect().catch(() => undefined);
}
