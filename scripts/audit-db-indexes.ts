import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

type RequiredIndex = {
  model: string;
  label: string;
  keys: Record<string, 1 | -1 | "text">;
  unique?: boolean;
};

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

function keySignature(keys: Record<string, unknown>): string {
  return Object.entries(keys)
    .map(([key, value]) => `${key}:${String(value)}`)
    .join(",");
}

const requiredIndexes: RequiredIndex[] = [
  { model: "User", label: "User email", keys: { emailNormalized: 1 }, unique: true },
  {
    model: "Account",
    label: "OAuth provider account",
    keys: { provider: 1, providerAccountId: 1 },
    unique: true,
  },
  { model: "Session", label: "Session token", keys: { tokenHash: 1 }, unique: true },
  { model: "Session", label: "Session expiry", keys: { expiresAt: 1 } },
  { model: "OtpVerification", label: "OTP expiry", keys: { expiresAt: 1 } },
  { model: "EmployeeAccess", label: "Employee access user", keys: { userId: 1 }, unique: true },
  { model: "EmployeeAccess", label: "Employee access active user", keys: { userId: 1, active: 1 } },
  { model: "Service", label: "Service slug", keys: { slug: 1 }, unique: true },
  { model: "Project", label: "Project slug", keys: { slug: 1 }, unique: true },
  { model: "Project", label: "Project status", keys: { status: 1 } },
  { model: "Delivery", label: "Delivery project", keys: { projectId: 1 }, unique: true },
  { model: "Delivery", label: "Delivery client review", keys: { clientId: 1, readyForReview: 1 } },
  { model: "Lead", label: "Lead status sort", keys: { status: 1, updatedAt: -1 } },
  {
    model: "Lead",
    label: "Lead assignment follow-up",
    keys: { status: 1, assignedTo: 1, nextFollowUpAt: 1 },
  },
  { model: "ContactSubmission", label: "Contact status date", keys: { status: 1, createdAt: -1 } },
  { model: "QuoteRequest", label: "Quote status date", keys: { status: 1, createdAt: -1 } },
  { model: "BlogPost", label: "Blog slug", keys: { slug: 1 }, unique: true },
  { model: "BlogPost", label: "Blog status published date", keys: { status: 1, publishedAt: -1 } },
  { model: "Client", label: "Client email", keys: { emailNormalized: 1 }, unique: true },
  { model: "Client", label: "Client user association", keys: { associatedUserId: 1 } },
  { model: "MediaAsset", label: "Media category date", keys: { category: 1, createdAt: -1 } },
  {
    model: "TrustedBrand",
    label: "Trusted brand active order",
    keys: { active: 1, displayOrder: 1 },
  },
  { model: "Invoice", label: "Invoice number", keys: { invoiceNumber: 1 }, unique: true },
  { model: "Invoice", label: "Invoice status due date", keys: { status: 1, dueDate: 1 } },
  {
    model: "Payment",
    label: "Payment provider transaction",
    keys: { provider: 1, providerTransactionId: 1 },
  },
  { model: "Payment", label: "Payment status date", keys: { status: 1, createdAt: -1 } },
  {
    model: "PaymentWebhookEvent",
    label: "Webhook event ID",
    keys: { provider: 1, eventId: 1 },
    unique: true,
  },
  {
    model: "MaintenancePlan",
    label: "Maintenance renewal status",
    keys: { status: 1, renewalDate: 1 },
  },
  {
    model: "ClientNotification",
    label: "Client notifications",
    keys: { clientId: 1, readAt: 1, createdAt: -1 },
  },
  {
    model: "ClientNotification",
    label: "Client user notifications",
    keys: { userId: 1, readAt: 1, createdAt: -1 },
  },
  {
    model: "ClientNotification",
    label: "Client recipient notifications",
    keys: { recipientRole: 1, recipientUserId: 1, readAt: 1, createdAt: -1 },
  },
  {
    model: "ClientNotification",
    label: "Client notification entity",
    keys: { clientId: 1, entityType: 1, entityId: 1 },
  },
  {
    model: "AdminNotification",
    label: "Admin notifications",
    keys: { readAt: 1, createdAt: -1 },
  },
  {
    model: "AdminNotification",
    label: "Admin notification audience",
    keys: { recipientRole: 1, readAt: 1, createdAt: -1 },
  },
  {
    model: "AdminNotification",
    label: "Employee module notifications",
    keys: { module: 1, recipientRole: 1, readAt: 1, createdAt: -1 },
  },
  {
    model: "SupportTicket",
    label: "Support-ticket lookup",
    keys: { clientId: 1, status: 1, updatedAt: -1 },
  },
  {
    model: "NewsletterSubscriber",
    label: "Newsletter subscriber email",
    keys: { emailNormalized: 1 },
    unique: true,
  },
  {
    model: "NewsletterSubscriber",
    label: "Newsletter subscriber status",
    keys: { status: 1, subscribedAt: -1 },
  },
  { model: "MediaAsset", label: "Media storage key", keys: { storageKey: 1 }, unique: true },
];

loadDotEnv();

const ensure = process.argv.includes("--ensure");
const { getServerEnv, redactMongoUri } = await import("@/server/config/env");
const { connectMongo } = await import("@/server/db/mongodb");
await Promise.all([
  import("@/server/models/Account.ts"),
  import("@/server/models/AdminNotification.ts"),
  import("@/server/models/BlogPost.ts"),
  import("@/server/models/Client.ts"),
  import("@/server/models/ClientNotification.ts"),
  import("@/server/models/ContactSubmission.ts"),
  import("@/server/models/Delivery.ts"),
  import("@/server/models/EmployeeAccess.ts"),
  import("@/server/models/Invoice.ts"),
  import("@/server/models/Lead.ts"),
  import("@/server/models/MaintenancePlan.ts"),
  import("@/server/models/MediaAsset.ts"),
  import("@/server/models/NewsletterSubscriber.ts"),
  import("@/server/models/OtpVerification.ts"),
  import("@/server/models/Payment.ts"),
  import("@/server/models/PaymentWebhookEvent.ts"),
  import("@/server/models/Project.ts"),
  import("@/server/models/QuoteRequest.ts"),
  import("@/server/models/Service.ts"),
  import("@/server/models/Session.ts"),
  import("@/server/models/SupportTicket.ts"),
  import("@/server/models/TrustedBrand.ts"),
  import("@/server/models/User.ts"),
]);

const env = getServerEnv({ requireDatabase: true });
console.log("Growavro database index audit");
console.log(`Database: ${env.mongodbDbName}`);
console.log(`Host: ${redactMongoUri(env.mongodbUri)}`);

try {
  await connectMongo();
  if (ensure) {
    for (const model of Object.values(mongoose.models)) {
      await model.createIndexes();
    }
  }

  const missing: RequiredIndex[] = [];
  for (const expected of requiredIndexes) {
    const model = mongoose.models[expected.model];
    if (!model) {
      missing.push(expected);
      console.log(`MISSING ${expected.label}: model ${expected.model} is not registered`);
      continue;
    }

    const indexes = await model.collection.indexes();
    const expectedSignature = keySignature(expected.keys);
    const found = indexes.some((index) => {
      const keyMatches = keySignature(index.key as Record<string, unknown>) === expectedSignature;
      const uniqueMatches = expected.unique ? index.unique === true : true;
      return keyMatches && uniqueMatches;
    });

    if (found) {
      console.log(`OK ${expected.label}: ${model.collection.collectionName} ${expectedSignature}`);
    } else {
      missing.push(expected);
      console.log(
        `MISSING ${expected.label}: ${model.collection.collectionName} ${expectedSignature}`,
      );
    }
  }

  if (missing.length) {
    console.error(
      `Index audit failed: ${missing.length} required index(es) missing. Run with --ensure only after reviewing the target database.`,
    );
    process.exitCode = 1;
  }
} finally {
  await mongoose.disconnect().catch(() => undefined);
}
