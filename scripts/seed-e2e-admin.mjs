import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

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

loadDotEnv();

const { MONGODB_URI, MONGODB_DB_NAME, E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, NODE_ENV } = process.env;

function assertE2EDatabaseName(name) {
  if (!name) throw new Error("MONGODB_DB_NAME is required.");
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(name)) {
    throw new Error("Refusing to seed an E2E admin outside an e2e/test database.");
  }
}

if (NODE_ENV === "production") {
  throw new Error("Refusing to seed an E2E admin in production.");
}
if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
assertE2EDatabaseName(MONGODB_DB_NAME);
if (!E2E_ADMIN_EMAIL) throw new Error("E2E_ADMIN_EMAIL is required.");
if (!E2E_ADMIN_PASSWORD || E2E_ADMIN_PASSWORD.length < 10) {
  throw new Error("E2E_ADMIN_PASSWORD must be at least 10 characters.");
}

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });

const userSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    emailNormalized: { type: String, unique: true },
    passwordHash: String,
    role: String,
    authProviders: [String],
    emailVerified: Boolean,
    status: String,
    lastLoginAt: Date,
    e2eTestAccount: Boolean,
  },
  { timestamps: true },
);

const User = mongoose.models.User ?? mongoose.model("User", userSchema);
const email = E2E_ADMIN_EMAIL.trim();
const emailNormalized = email.toLowerCase();
const now = new Date();

await User.updateOne(
  { emailNormalized },
  {
    $set: {
      name: "Growavro E2E Admin",
      email,
      emailNormalized,
      passwordHash: await bcrypt.hash(E2E_ADMIN_PASSWORD, 12),
      role: "admin",
      authProviders: ["local"],
      emailVerified: true,
      status: "active",
      e2eTestAccount: true,
      updatedAt: now,
    },
    $setOnInsert: {
      createdAt: now,
    },
  },
  { upsert: true },
);

console.log("E2E admin account is ready.");
await mongoose.disconnect();
