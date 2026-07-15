import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { BACKEND_E2E_SKIP_MESSAGE, hasAdminE2EConfig, installCleanStorage } from "./helpers";

type ApiPayload<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: { code: string; message: string } };

type OtpPurpose = "signup_email_verification" | "forgot_password";

test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("admin APIs reject unauthenticated and client-role sessions", async ({ page }) => {
  const unauthenticatedResponse = await page.request.get("/api/admin/services");
  await expectApiError(unauthenticatedResponse, 401);

  const email = `${uniqueId("rbac-client")}@growavro.test`;
  const password = "E2eClient!2345";
  const now = new Date();

  await withDb(async (db) => {
    await db.collection("users").updateOne(
      { emailNormalized: email },
      {
        $set: {
          name: "Growavro E2E Client RBAC",
          email,
          emailNormalized: email,
          passwordHash: await bcrypt.hash(password, 12),
          role: "client",
          emailVerified: true,
          status: "active",
          e2eTestAccount: true,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  });

  const loginResponse = await postWithCsrf(page, "/api/auth/login", {
    email,
    password,
    expectedRole: "client",
    remember: false,
  });
  await expectSuccess(loginResponse);

  const clientRoleResponse = await page.request.get("/api/admin/services");
  await expectApiError(clientRoleResponse, 403);
});

test("contact and quote submissions persist safe MongoDB records", async ({ page }) => {
  const id = uniqueId("submission");
  const contactEmail = `${id}-contact@growavro.test`;
  const quoteEmail = `${id}-quote@growavro.test`;

  const contactBody = {
    name: "E2E Contact Lead",
    business: "Growavro E2E Co",
    email: contactEmail,
    phone: "+91 70000 00001",
    country: "India",
    service: "Website Development",
    budget: "Under test budget",
    timeline: "ASAP",
    message: "Runtime contact persistence verification message.",
    contact: "Email",
    sourceRoute: "/contact-e2e",
    website: "",
  };
  const contactResponse = await page.request.post("/api/contact", { data: contactBody });
  await expectSuccess(contactResponse, 201);

  const spamResponse = await page.request.post("/api/contact", {
    data: { ...contactBody, email: `${id}-spam@growavro.test`, website: "bot-filled" },
  });
  await expectApiError(spamResponse, 422);

  const quoteBody = {
    service: "Website Development",
    business: "Growavro Quote E2E Co",
    country: "India",
    description: "Runtime quote persistence verification message.",
    budget: "Under test budget",
    timeline: "In 1 month",
    name: "E2E Quote Lead",
    email: quoteEmail,
    phone: "+91 70000 00002",
    sourceRoute: "/quote-e2e",
    website: "",
  };
  const quoteResponse = await page.request.post("/api/quote", { data: quoteBody });
  await expectSuccess(quoteResponse, 201);

  await withDb(async (db) => {
    const contact = await db.collection("contactsubmissions").findOne({ email: contactEmail });
    expect(contact).toMatchObject({
      name: contactBody.name,
      email: contactEmail,
      company: contactBody.business,
      sourceRoute: "/contact-e2e",
      status: "new",
    });
    expect(contact?.ipHash).toEqual(expect.any(String));
    expect(contact?.website).toBeUndefined();

    const spamCount = await db
      .collection("contactsubmissions")
      .countDocuments({ email: `${id}-spam@growavro.test` });
    expect(spamCount).toBe(0);

    const quote = await db.collection("quoterequests").findOne({ email: quoteEmail });
    expect(quote).toMatchObject({
      name: quoteBody.name,
      email: quoteEmail,
      company: quoteBody.business,
      sourceRoute: "/quote-e2e",
      status: "new",
    });
    expect(quote?.ipHash).toEqual(expect.any(String));
    expect(quote?.website).toBeUndefined();
  });
});

test("signup OTP and password reset use hashed codes and revoke existing sessions", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const email = `${uniqueId("client")}@growavro.test`;
  const password = "E2eStart!2345";
  const newPassword = "E2eReset!2345";

  const signupResponse = await postWithCsrf(page, "/api/auth/signup", {
    name: "Growavro E2E Client",
    email,
    password,
    confirmPassword: password,
    termsAccepted: true,
  });
  await expectSuccess(signupResponse, 201);

  await withDb(async (db) => {
    const user = await db.collection("users").findOne({ emailNormalized: email });
    expect(user).toMatchObject({
      emailNormalized: email,
      role: "client",
      emailVerified: false,
      status: "pending",
    });
    expect(user?.passwordHash).toEqual(expect.any(String));
    expect(user?.passwordHash).not.toContain(password);

    const otp = await latestOtp(db, email, "signup_email_verification");
    expect(otp?.otpHash).toMatch(/^[a-f0-9]{64}$/);
    expect(otp?.otp).toBeUndefined();
    expect(otp?.consumed).toBe(false);
  });

  const signupOtp = await readOtpCode(email, "signup_email_verification");
  const verifyResponse = await postWithCsrf(page, "/api/auth/verify-email", {
    email,
    otp: signupOtp,
    remember: true,
  });
  await expectSuccess(verifyResponse);

  const sessionCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === "growavro_session",
  );
  expect(sessionCookie).toMatchObject({
    httpOnly: true,
    sameSite: "Lax",
    secure: false,
  });
  expect(sessionCookie?.value.length).toBeGreaterThan(20);

  await page.goto("/");
  const authStorage = await page.evaluate(() =>
    Object.fromEntries(
      Object.entries(window.localStorage).filter(([key]) =>
        /auth|password|otp|oauth|token|growavro:auth-session:v1/i.test(key),
      ),
    ),
  );
  expect(authStorage).toEqual({});

  const forgotResponse = await postWithCsrf(page, "/api/auth/forgot-password", { email });
  await expectSuccess(forgotResponse);

  const resetOtp = await readOtpCode(email, "forgot_password");
  const invalidOtpResponse = await postWithCsrf(page, "/api/auth/reset-password", {
    email,
    otp: "000000",
    password: newPassword,
    confirmPassword: newPassword,
  });
  await expectApiError(invalidOtpResponse, 400);

  const resetResponse = await postWithCsrf(page, "/api/auth/reset-password", {
    email,
    otp: resetOtp,
    password: newPassword,
    confirmPassword: newPassword,
  });
  await expectSuccess(resetResponse);

  await withDb(async (db) => {
    const user = await db.collection("users").findOne({ emailNormalized: email });
    expect(user).toMatchObject({
      emailVerified: true,
      status: "active",
    });
    expect(user?.passwordHash).toEqual(expect.any(String));
    expect(user?.passwordHash).not.toContain(newPassword);

    const activeSessions = await db
      .collection("sessions")
      .countDocuments({ userId: user?._id, revoked: false });
    expect(activeSessions).toBe(0);

    const forgotOtp = await latestOtp(db, email, "forgot_password");
    expect(forgotOtp?.attemptCount).toBe(1);
    expect(forgotOtp?.consumed).toBe(true);
  });

  const oldLoginResponse = await postWithCsrf(page, "/api/auth/login", {
    email,
    password,
    expectedRole: "client",
  });
  await expectApiError(oldLoginResponse, 401);

  const newLoginResponse = await postWithCsrf(page, "/api/auth/login", {
    email,
    password: newPassword,
    expectedRole: "client",
  });
  await expectSuccess(newLoginResponse);
});

async function postWithCsrf(
  page: Page,
  path: string,
  data: Record<string, unknown>,
): Promise<APIResponse> {
  const csrfResponse = await getCsrfResponse(page);
  const csrfPayload = (await csrfResponse.json()) as ApiPayload<{ csrfToken: string }>;
  if (!csrfPayload.success) throw new Error("Unable to create CSRF token for E2E request.");
  return page.request.post(path, {
    data,
    headers: { "x-csrf-token": csrfPayload.data.csrfToken },
  });
}

async function getCsrfResponse(page: Page): Promise<APIResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await page.request.get("/api/auth/csrf");
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : "";
      if (!/ECONNRESET|ECONNREFUSED|socket hang up/i.test(message)) throw error;
    }
  }
  throw lastError;
}

async function expectSuccess<T>(response: APIResponse, status = 200): Promise<T> {
  expect(response.status()).toBe(status);
  const payload = (await response.json()) as ApiPayload<T>;
  expect(payload.success).toBe(true);
  if (!payload.success) throw new Error("Expected successful API response.");
  return payload.data;
}

async function expectApiError(response: APIResponse, status: number): Promise<void> {
  expect(response.status()).toBe(status);
  const payload = (await response.json()) as ApiPayload<unknown>;
  expect(payload.success).toBe(false);
}

async function withDb<T>(callback: (db: mongoose.mongo.Db) => Promise<T>): Promise<T> {
  assertSafeE2EEnv();
  await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.MONGODB_DB_NAME });
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB database handle is unavailable.");
    return await callback(db);
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

async function latestOtp(db: mongoose.mongo.Db, email: string, purpose: OtpPurpose) {
  return db
    .collection("otpverifications")
    .findOne({ emailNormalized: email, purpose }, { sort: { createdAt: -1 } });
}

async function readOtpCode(email: string, purpose: OtpPurpose): Promise<string> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required for OTP verification tests.");

  return withDb(async (db) => {
    const otp = await latestOtp(db, email, purpose);
    if (!otp?.otpHash || typeof otp.otpHash !== "string") {
      throw new Error(`No OTP hash found for ${purpose}.`);
    }

    for (let value = 100000; value <= 999999; value += 1) {
      const candidate = value.toString();
      const digest = crypto
        .createHmac("sha256", secret)
        .update(`${purpose}:${candidate}`)
        .digest("hex");
      if (digest === otp.otpHash) return candidate;
    }

    throw new Error(`Unable to derive ${purpose} OTP from hash.`);
  });
}

function assertSafeE2EEnv(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Backend E2E DB helpers refuse NODE_ENV=production.");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("Backend E2E DB helpers require an e2e/test database name.");
  }
}

function uniqueId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `e2e-${prefix}-${Date.now().toString(36)}-${random}`;
}
