import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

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

function missingRequiredBackendEnv(): string[] {
  return ["MONGODB_URI", "MONGODB_DB_NAME", "E2E_ADMIN_EMAIL", "E2E_ADMIN_PASSWORD"].filter(
    (name) => !process.env[name]?.trim(),
  );
}

function assertSafeRuntimeEnvironment(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Full backend E2E refuses to run with NODE_ENV=production.");
  }

  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("Full backend E2E requires MONGODB_DB_NAME to contain e2e or test.");
  }
}

async function verifyE2EAdmin(): Promise<void> {
  const email = process.env.E2E_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("E2E_ADMIN_EMAIL is required.");

  const userSchema = new mongoose.Schema(
    {
      emailNormalized: String,
      role: String,
      emailVerified: Boolean,
      status: String,
      e2eTestAccount: Boolean,
    },
    { timestamps: true },
  );
  const User = mongoose.models.User ?? mongoose.model("User", userSchema);

  await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.MONGODB_DB_NAME });
  try {
    const user = await User.findOne({ emailNormalized: email })
      .select("emailNormalized role emailVerified status e2eTestAccount")
      .lean<{
        emailNormalized?: string;
        role?: string;
        emailVerified?: boolean;
        status?: string;
        e2eTestAccount?: boolean;
      }>();

    if (
      !user ||
      user.role !== "admin" ||
      user.emailVerified !== true ||
      user.status !== "active" ||
      user.e2eTestAccount !== true
    ) {
      throw new Error(
        "Full backend E2E requires a seeded active verified admin marked e2eTestAccount.",
      );
    }
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

async function verifyMongoPing(): Promise<void> {
  await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.MONGODB_DB_NAME });
  try {
    await mongoose.connection.db?.admin().ping();
  } catch (error) {
    throw new Error(
      `MongoDB preflight failed before full backend E2E: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

export default async function globalSetup() {
  if (process.env.REQUIRE_BACKEND_E2E !== "true") return;
  loadDotEnv();

  const missing = missingRequiredBackendEnv();
  if (missing.length) {
    throw new Error(
      `Full backend E2E is enabled, but required environment variables are missing: ${missing.join(
        ", ",
      )}`,
    );
  }
  assertSafeRuntimeEnvironment();

  await verifyMongoPing();
  await verifyE2EAdmin();
}
