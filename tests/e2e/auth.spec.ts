import { expect, test, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BACKEND_E2E_SKIP_MESSAGE,
  adminLogin,
  expectProtectedRedirect,
  hasAdminE2EConfig,
  installLegacyAuthSession,
  installMalformedLegacyAuthSession,
  installCleanStorage,
  waitForHydration,
} from "./helpers";

const ADMIN_DASHBOARD_MENU_ITEM = /^(admin )?dashboard$/i;
const LOGOUT_MENU_ITEM = /^(logout|sign out)$/i;

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("admin login validates inputs, rejects bad credentials, toggles password visibility", async ({
  page,
}) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await page.goto("/admin/login");
  await waitForHydration(page);
  await expect(page.getByRole("heading", { name: /sign in to your account/i })).toBeVisible();

  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText("Email is required")).toBeVisible();
  await expect(page.getByText("Password is required")).toBeVisible();

  await page.getByLabel("Email").fill("not-an-email");
  await page.locator("#password").fill("123456");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText("Enter a valid email")).toBeVisible();

  await page.getByLabel("Email").fill("unknown@growavro.com");
  await page.locator("#password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText("Invalid email or password.")).toBeVisible();

  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("#password").fill("Wrong@123");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText("Invalid email or password.")).toBeVisible();

  const password = page.locator("#password");
  await password.fill(ADMIN_PASSWORD);
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: /show password/i }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: /hide password/i }).click();
  await expect(password).toHaveAttribute("type", "password");
});

test("valid admin login restores attempted destination and remember-me persists", async ({
  page,
}) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await page.goto("/admin/login?redirect=%2Fadmin%2Fservices%2Fnew", {
    waitUntil: "domcontentloaded",
  });
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page).toHaveURL(/redirect=/);
  await expect(page).not.toHaveURL(/%252F/);

  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("#password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/admin\/services\/new/);
  await expect(page.getByRole("heading", { name: /New service/i })).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/admin\/services\/new/);
  await expect(page.getByRole("heading", { name: /New service/i })).toBeVisible();
});

test("admin login updates public header navigation without a reload", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expectHeaderGuestActions(page);

  await openHeaderLogin(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(ADMIN_EMAIL);
  await dialog.locator("#auth-login-password").fill(ADMIN_PASSWORD);
  await dialog.getByRole("button", { name: /^sign in$/i }).click();

  await expect(dialog).toHaveCount(0);
  await expectAdminDashboardAction(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expectAdminDashboardAction(page);

  await openAdminDashboardAction(page);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: /Welcome back, Growavro/i })).toBeVisible();
});

test("header logout restores guest actions", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await adminLogin(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expectAdminDashboardAction(page);

  await logoutFromHeader(page);
  await expectHeaderGuestActions(page);
  await expectNoAdminDashboardAction(page);
});

test("client login never shows admin dashboard and cannot access admin routes", async ({
  page,
}) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  const email = `${uniqueId("client-ui")}@growavro.test`;
  const password = "ClientUi1!";
  await upsertE2EUser({ email, password, role: "client" });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await openHeaderLogin(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(email);
  await dialog.locator("#auth-login-password").fill(password);
  await dialog.getByRole("button", { name: /^sign in$/i }).click();

  await expect(dialog).toHaveCount(0);
  await expectNoAdminDashboardAction(page);

  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/unauthorized$/);
});

test("database role changes are reflected after session refresh", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  const email = `${uniqueId("role-refresh")}@growavro.test`;
  const password = "RoleRefresh1!";
  await upsertE2EUser({ email, password, role: "client" });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await openHeaderLogin(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(email);
  await dialog.locator("#auth-login-password").fill(password);
  await dialog.getByRole("button", { name: /^sign in$/i }).click();

  await expect(dialog).toHaveCount(0);
  await expectNoAdminDashboardAction(page);

  await withDb(async (db) => {
    await db
      .collection("users")
      .updateOne({ emailNormalized: email }, { $set: { role: "admin", updatedAt: new Date() } });
  });

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expectAdminDashboardAction(page);

  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/admin$/);
});

test("signup form shows field errors and valid signup advances to OTP", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  const email = `${uniqueId("signup-ui")}@growavro.test`;
  await deleteE2EUser(email);

  await page.goto("/signup", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);

  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
  await expect(page.getByText("You must accept the Terms and Privacy Policy.")).toBeVisible();

  await page.getByLabel("Full name").fill("Growavro Signup Client");
  await page.getByLabel("Email").fill("not-an-email");
  await page.locator("#auth-signup-password").fill("weak");
  await page.locator("#auth-signup-confirm-password").fill("different");
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.locator("#auth-signup-password").fill("SignupUi1!");
  await page.locator("#auth-signup-confirm-password").fill("SignupUi1!");
  await page.getByRole("checkbox", { name: /i agree to the/i }).click();
  await page.getByRole("button", { name: /create account/i }).click();

  await expect(page.getByRole("heading", { name: /verify your email/i })).toBeVisible();
  await expect(page.getByText("Please check the highlighted fields.")).toHaveCount(0);
  await withDb(async (db) => {
    const user = await db.collection("users").findOne({ emailNormalized: email });
    expect(user).toBeNull();
    const otp = await db.collection("otpverifications").findOne({
      emailNormalized: email,
      purpose: "signup_email_verification",
      consumed: false,
    });
    expect(otp?.pendingSignup).toMatchObject({
      email,
      name: "Growavro Signup Client",
    });
    expect(otp?.pendingSignup?.passwordHash).toEqual(expect.any(String));
    expect(otp?.pendingSignup?.passwordHash).not.toBe("SignupUi1!");
  });
});

test("remember-me disabled creates a current browser session", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await adminLogin(page, { remember: false });
  await expect(page.getByRole("heading", { name: /Welcome back, Growavro/i })).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/admin$/);
});

test("legacy localStorage auth sessions are ignored without crashing", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);
  test.setTimeout(90_000);

  await installLegacyAuthSession(page, "admin", -1000);
  await expectProtectedRedirect(page, "/admin");
  await expect(page.getByText(/Welcome back/i)).toHaveCount(0);

  const malformedPage = await page.context().newPage();
  await installCleanStorage(malformedPage);
  await installMalformedLegacyAuthSession(malformedPage);
  await expectProtectedRedirect(malformedPage, "/admin");
  await expect(malformedPage.getByText(/Welcome back/i)).toHaveCount(0);
  await malformedPage.close();
});

test("unauthenticated protected route guards behave without loops or flashes", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  test.slow();

  const protectedRoutes = [
    "/admin",
    "/admin/services",
    "/admin/services/new",
    "/admin/projects",
    "/admin/projects/new",
    "/admin/deliveries",
  ];

  for (const route of protectedRoutes) {
    const routePage = await page.context().newPage();
    await installCleanStorage(routePage);
    await expectProtectedRedirect(routePage, route);
    await expect(routePage.getByText(/Welcome back/i)).toHaveCount(0);
    await routePage.close();
  }
});

test("authenticated admin is redirected away from the login page", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await adminLogin(page);
  await page.goto("/admin/login");
  await expect(page).toHaveURL(/\/admin$/);
});

test("logout clears the stored session", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await adminLogin(page, { redirect: "/admin/team" });
  await logoutFromAdminShell(page);
  await expect(page).toHaveURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"));
  await expectHeaderGuestActions(page);
  await expectNoAdminDashboardAction(page);
  await page.goto("/admin/team", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expect(page).toHaveURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"));
  await expectNoAdminDashboardAction(page);
});

async function expectHeaderGuestActions(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await expect(page.getByRole("button", { name: /^login$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^signup$/i })).toBeVisible();
    await page.keyboard.press("Escape");
    return;
  }

  const header = page.locator("header");
  await expect(header.getByRole("button", { name: /^login$/i })).toBeVisible();
  await expect(header.getByRole("button", { name: /^signup$/i })).toBeVisible();
}

async function openHeaderLogin(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await page.getByRole("button", { name: /^login$/i }).click();
    return;
  }

  await page
    .locator("header")
    .getByRole("button", { name: /^login$/i })
    .click();
}

async function expectAdminDashboardAction(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await expect(page.getByRole("link", { name: ADMIN_DASHBOARD_MENU_ITEM })).toBeVisible();
    await page.keyboard.press("Escape");
    return;
  }

  await expect(
    page.locator("header").getByRole("link", { name: /admin dashboard/i }),
  ).toBeVisible();
  await page
    .locator("header")
    .getByRole("button", { name: /account/i })
    .click();
  await expect(page.getByRole("menuitem", { name: ADMIN_DASHBOARD_MENU_ITEM })).toBeVisible();
  await page.keyboard.press("Escape");
}

async function expectNoAdminDashboardAction(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await expect(page.getByRole("link", { name: ADMIN_DASHBOARD_MENU_ITEM })).toHaveCount(0);
    await page.keyboard.press("Escape");
    return;
  }

  await expect(page.locator("header").getByRole("link", { name: /admin dashboard/i })).toHaveCount(
    0,
  );
  const accountButton = page.locator("header").getByRole("button", { name: /account/i });
  if (await accountButton.isVisible().catch(() => false)) {
    await accountButton.click();
    await expect(page.getByRole("menuitem", { name: ADMIN_DASHBOARD_MENU_ITEM })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
}

async function openAdminDashboardAction(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await page.getByRole("link", { name: ADMIN_DASHBOARD_MENU_ITEM }).click();
    return;
  }

  await page
    .locator("header")
    .getByRole("link", { name: /admin dashboard/i })
    .click();
}

async function logoutFromHeader(page: Page) {
  if (isMobile(page)) {
    await openPublicMobileMenu(page);
    await page.getByRole("button", { name: /^logout$/i }).click();
    return;
  }

  await page
    .locator("header")
    .getByRole("button", { name: /account/i })
    .click();
  await page.getByRole("menuitem", { name: LOGOUT_MENU_ITEM }).click();
}

async function logoutFromAdminShell(page: Page) {
  const accountButton = page.getByRole("button", { name: /account/i }).first();
  if (await accountButton.isVisible().catch(() => false)) {
    await accountButton.click();
    await page.getByRole("menuitem", { name: LOGOUT_MENU_ITEM }).click();
    return;
  }

  await page.getByRole("button", { name: /^logout$/i }).click();
}

async function openPublicMobileMenu(page: Page) {
  await page.getByRole("button", { name: /open menu/i }).click();
  await expect(page.getByRole("link", { name: /^home$/i })).toBeVisible();
}

function isMobile(page: Page): boolean {
  return (page.viewportSize()?.width ?? 1280) < 768;
}

async function upsertE2EUser(input: { email: string; password: string; role: "admin" | "client" }) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection("users").updateOne(
      { emailNormalized: input.email },
      {
        $set: {
          name: input.role === "admin" ? "Growavro Role Admin" : "Growavro E2E Client",
          email: input.email,
          emailNormalized: input.email,
          passwordHash: await bcrypt.hash(input.password, 12),
          role: input.role,
          authProviders: ["local"],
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
}

async function deleteE2EUser(email: string) {
  await withDb(async (db) => {
    const user = await db.collection("users").findOne({ emailNormalized: email });
    if (user?._id) {
      await db.collection("sessions").deleteMany({ userId: user._id });
    }
    await db.collection("otpverifications").deleteMany({ emailNormalized: email });
    await db.collection("users").deleteMany({ emailNormalized: email, e2eTestAccount: true });
  });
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

function assertSafeE2EEnv(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Auth E2E DB helpers refuse NODE_ENV=production.");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("Auth E2E DB helpers require an e2e/test database name.");
  }
}

function uniqueId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `e2e-${prefix}-${Date.now().toString(36)}-${random}`;
}
