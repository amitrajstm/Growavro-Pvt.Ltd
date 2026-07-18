import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const PROJECTS_PRESET = [
  { module: "dashboard", actions: ["view"] },
  { module: "projects", actions: ["view", "create", "edit"] },
  { module: "deliveries", actions: ["view", "create", "edit", "approve"] },
  { module: "clients", actions: ["view"] },
  { module: "support", actions: ["view", "edit"] },
  { module: "media", actions: ["view", "create"] },
];

const E2E_TEST_ID = "phase3d-employee-seed";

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
    throw new Error("Refusing to seed an E2E employee outside an e2e/test database.");
  }
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function requiredPassword(value) {
  if (!value || value.length < 10) {
    throw new Error("E2E_EMPLOYEE_PASSWORD must be at least 10 characters.");
  }
  return value;
}

async function cleanup(db, employeeEmail) {
  const users = db.collection("users");
  const employee = await users.findOne({ emailNormalized: employeeEmail });
  if (employee && !employee.e2eTestAccount) {
    throw new Error("Refusing to clean an employee user that is not marked e2eTestAccount.");
  }
  const employeeUserIds = employee?._id ? [employee._id] : [];
  await Promise.all([
    db.collection("employeeaccesses").deleteMany({
      $or: [{ e2eTestId: E2E_TEST_ID }, { userId: { $in: employeeUserIds } }],
    }),
    db.collection("sessions").deleteMany({ userId: { $in: employeeUserIds } }),
    db.collection("invoices").deleteMany({ e2eTestId: E2E_TEST_ID }),
    db.collection("payments").deleteMany({ e2eTestId: E2E_TEST_ID }),
    db.collection("clients").deleteMany({ e2eTestId: E2E_TEST_ID }),
    db.collection("deliveries").deleteMany({ e2eTestId: E2E_TEST_ID }),
    db.collection("projects").deleteMany({ e2eTestId: E2E_TEST_ID }),
    db.collection("auditlogs").deleteMany({
      $or: [{ userId: { $in: employeeUserIds } }, { entityId: { $regex: E2E_TEST_ID } }],
    }),
    users.deleteMany({ emailNormalized: employeeEmail, e2eTestAccount: true }),
  ]);
}

loadDotEnv();

const { MONGODB_URI, MONGODB_DB_NAME, E2E_EMPLOYEE_EMAIL, E2E_EMPLOYEE_PASSWORD, NODE_ENV } =
  process.env;

if (NODE_ENV === "production") {
  throw new Error("Refusing to seed an E2E employee in production.");
}
if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
assertE2EDatabaseName(MONGODB_DB_NAME);
if (!E2E_EMPLOYEE_EMAIL) throw new Error("E2E_EMPLOYEE_EMAIL is required.");
const email = normalizeEmail(E2E_EMPLOYEE_EMAIL);
const password = requiredPassword(E2E_EMPLOYEE_PASSWORD);

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });

try {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB database handle is unavailable.");

  if (process.argv.includes("--cleanup")) {
    await cleanup(db, email);
    console.log("E2E employee seed data removed.");
  } else {
    const users = db.collection("users");
    const existingUser = await users.findOne({ emailNormalized: email });
    if (existingUser && !existingUser.e2eTestAccount) {
      throw new Error(
        "Refusing to modify an existing non-E2E user. Choose a dedicated E2E_EMPLOYEE_EMAIL.",
      );
    }

    const now = new Date();
    const userId = existingUser?._id ?? new mongoose.Types.ObjectId();
    const clientId = new mongoose.Types.ObjectId("660000000000000000000301");
    const projectId = new mongoose.Types.ObjectId("660000000000000000000302");
    const deliveryId = new mongoose.Types.ObjectId("660000000000000000000303");
    const invoiceId = new mongoose.Types.ObjectId("660000000000000000000304");

    await users.updateOne(
      { _id: userId },
      {
        $set: {
          name: "Growavro E2E Employee",
          email,
          emailNormalized: email,
          passwordHash: await bcrypt.hash(password, 12),
          role: "employee",
          authProviders: ["local"],
          emailVerified: true,
          status: "active",
          e2eTestAccount: true,
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    await db.collection("employeeaccesses").updateOne(
      { userId },
      {
        $set: {
          userId,
          department: "projects",
          permissions: PROJECTS_PRESET,
          active: true,
          updatedBy: userId,
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: {
          createdBy: userId,
          createdAt: now,
        },
      },
      { upsert: true },
    );

    await db.collection("clients").updateOne(
      { _id: clientId },
      {
        $set: {
          name: "Phase 3D E2E Client",
          company: "Phase 3D E2E Co",
          email: "phase3d-client@growavro.test",
          emailNormalized: "phase3d-client@growavro.test",
          country: "India",
          status: "active",
          projects: [projectId],
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    await db.collection("projects").updateOne(
      { _id: projectId },
      {
        $set: {
          title: "Phase 3D E2E Allowed Project",
          slug: "phase3d-e2e-allowed-project",
          clientName: "Phase 3D E2E Client",
          clientCompany: "Phase 3D E2E Co",
          clientCountry: "India",
          industry: "SaaS",
          services: ["Website Development"],
          technologies: ["React", "MongoDB"],
          summary: "Allowed project for Phase 3D employee RBAC tests.",
          description: "Allowed project for Phase 3D employee RBAC tests.",
          challenge: "Verify employee project permissions.",
          solution: "Seed deterministic test records.",
          features: ["RBAC"],
          results: [],
          startDate: now,
          expectedDeliveryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          status: "development",
          progress: 35,
          featured: false,
          published: false,
          createdBy: userId,
          updatedBy: userId,
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    await db.collection("deliveries").updateOne(
      { _id: deliveryId },
      {
        $set: {
          projectId,
          clientId,
          clientEmail: "phase3d-client@growavro.test",
          overallProgress: 40,
          status: "in-progress",
          readyForReview: false,
          milestones: [],
          files: [],
          revisionRequests: [],
          approvalActions: [],
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    await db.collection("invoices").updateOne(
      { _id: invoiceId },
      {
        $set: {
          invoiceNumber: "PHASE3D-E2E-001",
          clientId,
          projectId,
          lineItems: [
            { description: "Phase 3D RBAC fixture", quantity: 1, unitPrice: 100, amount: 100 },
          ],
          subtotal: 100,
          taxTotal: 0,
          discountTotal: 0,
          total: 100,
          amountPaid: 0,
          amountDue: 100,
          currency: "INR",
          status: "sent",
          issueDate: now,
          dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          billingDetails: {
            billingName: "Phase 3D E2E Client",
            billingEmail: "phase3d-client@growavro.test",
            company: "Phase 3D E2E Co",
            country: "India",
          },
          createdBy: userId,
          updatedBy: userId,
          e2eTestId: E2E_TEST_ID,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    console.log("E2E employee account and Phase 3D fixtures are ready.");
  }
} finally {
  await mongoose.disconnect().catch(() => undefined);
}
