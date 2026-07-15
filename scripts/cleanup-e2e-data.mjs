import fs from "node:fs";
import path from "node:path";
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

function assertE2EDatabaseName(name) {
  if (!name) throw new Error("MONGODB_DB_NAME is required.");
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(name)) {
    throw new Error("Refusing to clean data outside an e2e/test database.");
  }
}

function objectIds(values) {
  return values.filter(Boolean).map((value) => new mongoose.Types.ObjectId(value.toString()));
}

async function deleteMany(collection, filter) {
  const result = await collection.deleteMany(filter);
  return result.deletedCount ?? 0;
}

loadDotEnv();

const { MONGODB_URI, MONGODB_DB_NAME, E2E_ADMIN_EMAIL, NODE_ENV } = process.env;
const includeAdmin = process.argv.includes("--include-admin");

if (NODE_ENV === "production") {
  throw new Error("Refusing to clean E2E data in production.");
}
if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
assertE2EDatabaseName(MONGODB_DB_NAME);

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });

try {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB database handle is unavailable.");

  const users = db.collection("users");
  const services = db.collection("services");
  const projects = db.collection("projects");
  const deliveries = db.collection("deliveries");
  const sessions = db.collection("sessions");
  const accounts = db.collection("accounts");
  const otps = db.collection("otpverifications");
  const passwordResets = db.collection("passwordresets");
  const auditLogs = db.collection("auditlogs");
  const contacts = db.collection("contactsubmissions");
  const quotes = db.collection("quoterequests");

  const adminEmail = E2E_ADMIN_EMAIL?.trim().toLowerCase();
  const testUserFilter = {
    $or: [
      { emailNormalized: /@growavro\.test$/ },
      { email: /@growavro\.test$/i },
      { e2eTestAccount: true },
    ],
  };
  const allTestUsers = await users
    .find(testUserFilter, { projection: { _id: 1, emailNormalized: 1, e2eTestAccount: 1 } })
    .toArray();
  const deletedUserIds = allTestUsers
    .filter((user) => includeAdmin || user.emailNormalized !== adminEmail)
    .map((user) => user._id);
  const testUserIds = allTestUsers.map((user) => user._id);

  const serviceFilter = {
    $or: [
      { title: /^Runtime Service / },
      { slug: /^runtime-service-/ },
      { category: "Runtime QA" },
    ],
  };
  const projectFilter = {
    $or: [
      { title: /^Runtime Project / },
      { slug: /^runtime-project-/ },
      { slug: /^unsaved-project-/ },
    ],
  };
  const projectIds = await projects.find(projectFilter, { projection: { _id: 1 } }).toArray();
  const projectObjectIds = objectIds(projectIds.map((project) => project._id));
  const userObjectIds = objectIds(testUserIds);
  const deletedUserObjectIds = objectIds(deletedUserIds);

  const counts = {
    deliveries: await deleteMany(deliveries, { projectId: { $in: projectObjectIds } }),
    services: await deleteMany(services, serviceFilter),
    projects: await deleteMany(projects, projectFilter),
    contactSubmissions: await deleteMany(contacts, {
      $or: [{ email: /@growavro\.test$/ }, { sourceRoute: "/contact-e2e" }],
    }),
    quoteRequests: await deleteMany(quotes, {
      $or: [{ email: /@growavro\.test$/ }, { sourceRoute: "/quote-e2e" }],
    }),
    otpVerifications: await deleteMany(otps, { emailNormalized: /@growavro\.test$/ }),
    passwordResets: await deleteMany(passwordResets, { emailNormalized: /@growavro\.test$/ }),
    sessions: await deleteMany(sessions, { userId: { $in: userObjectIds } }),
    accounts: await deleteMany(accounts, { userId: { $in: deletedUserObjectIds } }),
    auditLogs: await deleteMany(auditLogs, {
      $or: [{ userId: { $in: userObjectIds } }, { entityId: { $in: testUserIds.map(String) } }],
    }),
    users: await deleteMany(users, { _id: { $in: deletedUserObjectIds } }),
  };

  console.log(`E2E cleanup completed for database ${MONGODB_DB_NAME}.`);
  for (const [name, count] of Object.entries(counts)) {
    console.log(`${name}: ${count}`);
  }
  if (!includeAdmin && adminEmail) {
    console.log("E2E admin user preserved; pass --include-admin for final removal.");
  }
} finally {
  await mongoose.disconnect().catch(() => undefined);
}
