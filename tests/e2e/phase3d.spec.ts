import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIResponse,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BACKEND_E2E_SKIP_MESSAGE,
  expectNoHorizontalOverflow,
  hasAdminE2EConfig,
  installCleanStorage,
  waitForAdminRouteReady,
  waitForHydration,
} from "./helpers";

type ApiPayload<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: { code: string; message: string } };

type Role = "admin" | "employee" | "client";

type AuthEntryPoint = { kind: "login" | "menu"; locator: Locator };

type SeededFixture = {
  tag: string;
  password: string;
  ids: {
    employeeProjects: mongoose.Types.ObjectId;
    employeeProjectsAccess: mongoose.Types.ObjectId;
    employeeContent: mongoose.Types.ObjectId;
    employeeContentAccess: mongoose.Types.ObjectId;
    employeeSales: mongoose.Types.ObjectId;
    employeeSalesAccess: mongoose.Types.ObjectId;
    clientUser: mongoose.Types.ObjectId;
    clientNoProfileUser: mongoose.Types.ObjectId;
    client: mongoose.Types.ObjectId;
    project: mongoose.Types.ObjectId;
    delivery: mongoose.Types.ObjectId;
    invoice: mongoose.Types.ObjectId;
    blogAuthor: mongoose.Types.ObjectId;
    blogCategory: mongoose.Types.ObjectId;
    blogPost: mongoose.Types.ObjectId;
    lead: mongoose.Types.ObjectId;
    activeBrand: mongoose.Types.ObjectId;
    inactiveBrand: mongoose.Types.ObjectId;
  };
  emails: {
    employeeProjects: string;
    employeeContent: string;
    employeeSales: string;
    client: string;
    clientNoProfile: string;
  };
};

const PROJECTS_PRESET = [
  { module: "dashboard", actions: ["view"] },
  { module: "projects", actions: ["view", "create", "edit"] },
  { module: "deliveries", actions: ["view", "create", "edit", "approve"] },
  { module: "clients", actions: ["view"] },
  { module: "support", actions: ["view", "edit"] },
  { module: "media", actions: ["view", "create"] },
];

const SALES_PRESET = [
  { module: "dashboard", actions: ["view"] },
  { module: "leads", actions: ["view", "create", "edit", "assign", "export"] },
  { module: "contact-messages", actions: ["view", "edit"] },
  { module: "quote-requests", actions: ["view", "edit", "assign"] },
  { module: "clients", actions: ["view", "create", "edit"] },
  { module: "projects", actions: ["view"] },
  { module: "invoices", actions: ["view"] },
];

test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("public capabilities and guest navigation expose only safe states", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expectGuestHeader(page);

  const capabilities = await expectSuccess<Record<string, unknown>>(
    await page.request.get("/api/capabilities"),
  );
  const serialized = JSON.stringify(capabilities);
  expect(capabilities).toMatchObject({
    auth: expect.objectContaining({ local: true }),
    payments: expect.objectContaining({ online: expect.any(Boolean) }),
    newsletter: expect.any(Boolean),
    mediaPublicDelivery: expect.any(Boolean),
  });
  expect(serialized).not.toMatch(
    /client_secret|api_key|webhook_secret|smtp|mongodb|session_secret|callback_secret/i,
  );
});

test("role-aware public navigation updates immediately after login and logout", async ({
  browser,
}) => {
  test.slow();
  const fixture = await seedPhase3DFixture("role-navigation");
  try {
    await assertRoleNavigation(browser, "admin", ADMIN_EMAIL, ADMIN_PASSWORD);
    await assertRoleNavigation(
      browser,
      "employee",
      fixture.emails.employeeProjects,
      fixture.password,
    );
    await assertRoleNavigation(browser, "client", fixture.emails.clientNoProfile, fixture.password);
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("client dashboard supports linked metrics and missing-client onboarding", async ({ page }) => {
  const fixture = await seedPhase3DFixture("client-dashboard");
  try {
    await loginViaApi(page, fixture.emails.client, fixture.password, "client");

    const dashboard = await expectSuccess<{
      client: { clientId?: string };
      metrics: { activeProjects: number; pendingInvoices: number };
      recentProjectUpdates: Array<{ id: string; title: string }>;
    }>(await page.request.get("/api/client/dashboard", { timeout: 30_000 }));
    expect(dashboard.client.clientId).toBe(fixture.ids.client.toString());
    expect(dashboard.metrics.activeProjects).toBe(1);
    expect(dashboard.metrics.pendingInvoices).toBe(1);
    expect(dashboard.recentProjectUpdates.map((project) => project.id)).toEqual([
      fixture.ids.project.toString(),
    ]);

    await page.goto("/client", { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    await expect(page.getByRole("heading", { name: /^Dashboard$/ })).toBeVisible();
    await expect(page.getByText(`Phase 3D Client Co ${fixture.tag}`)).toBeVisible();

    await clearBrowserSession(page);
    await loginViaApi(page, fixture.emails.clientNoProfile, fixture.password, "client");
    const emptyDashboard = await expectSuccess<{
      client: { clientId?: string };
      metrics: { activeProjects: number; pendingInvoices: number };
      quickActions: Array<{ href: string }>;
    }>(await page.request.get("/api/client/dashboard", { timeout: 30_000 }));
    expect(emptyDashboard.client.clientId ?? "").toBe("");
    expect(emptyDashboard.metrics.activeProjects).toBe(0);
    expect(emptyDashboard.metrics.pendingInvoices).toBe(0);
    expect(emptyDashboard.quickActions.map((action) => action.href)).toContain("/client/support");

    const projects = await expectSuccess<{ rows: unknown[]; total: number }>(
      await page.request.get("/api/client/projects"),
    );
    expect(projects).toMatchObject({ rows: [], total: 0 });

    await page.goto("/client", { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    await expect(page.getByText("Your client workspace is ready.")).toBeVisible();
    await expect(page.getByText("No projects have been assigned yet.").first()).toBeVisible();
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("employee sidebar, direct routes, APIs, and permission invalidation are enforced", async ({
  page,
}) => {
  const fixture = await seedPhase3DFixture("employee-rbac");
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await loginViaApi(page, fixture.emails.employeeProjects, fixture.password, "employee");

    await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
    await waitForAdminRouteReady(page);
    const nav = page.getByRole("navigation", { name: /admin navigation/i });
    await expect(nav.getByRole("link", { name: /^Projects$/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /^Project Deliveries$/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /^Invoices$/ })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: /^Employees$/ })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: /^Website Settings$/ })).toHaveCount(0);

    await expectSuccess(await page.request.get("/api/admin/projects"));
    await expectApiError(await page.request.get("/api/admin/invoices"), 403);
    await expectApiError(await page.request.get("/api/admin/employees"), 403);

    const updatedProject = await expectSuccess<{ progress: number }>(
      await mutateWithCsrf(page, "PATCH", `/api/admin/projects/${fixture.ids.project}`, {
        progress: 47,
      }),
    );
    expect(updatedProject.progress).toBe(47);

    await expectApiError(
      await mutateWithCsrf(page, "PATCH", `/api/admin/invoices/${fixture.ids.invoice}`, {
        notes: "Forbidden invoice edit from project employee.",
      }),
      403,
    );

    await withDb(async (db) => {
      await db.collection("employeeaccesses").updateOne(
        { _id: fixture.ids.employeeProjectsAccess },
        {
          $set: {
            permissions: [{ module: "dashboard", actions: ["view"] }],
            updatedAt: new Date(),
          },
        },
      );
    });

    await expectApiError(await page.request.get("/api/admin/projects"), 403);
    const session = await expectSuccess<{ user: { employeeAccess?: { permissions: unknown[] } } }>(
      await page.request.get("/api/auth/me"),
    );
    expect(JSON.stringify(session.user.employeeAccess?.permissions ?? [])).not.toContain(
      "projects",
    );

    await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/unauthorized$/);
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("admin and employee notification APIs are role-isolated", async ({ page }) => {
  const fixture = await seedPhase3DFixture("notification-isolation");
  const notificationIds = {
    adminOnly: new mongoose.Types.ObjectId(),
    employeeDirect: new mongoose.Types.ObjectId(),
    employeeModule: new mongoose.Types.ObjectId(),
    employeeOther: new mongoose.Types.ObjectId(),
    employeeFinance: new mongoose.Types.ObjectId(),
  };

  try {
    await withDb(async (db) => {
      const now = new Date();
      await db.collection("adminnotifications").insertMany([
        {
          _id: notificationIds.adminOnly,
          recipientRole: "admin",
          type: "security.provider_alert",
          title: `Admin security ${fixture.tag}`,
          body: `ADMIN-ONLY-${fixture.tag}`,
          href: "/admin/website-settings",
          sensitive: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          _id: notificationIds.employeeDirect,
          recipientRole: "employee",
          recipientUserId: fixture.ids.employeeProjects,
          type: "project.assigned",
          title: `Direct project ${fixture.tag}`,
          body: `DIRECT-${fixture.tag}`,
          href: `/admin/projects/${fixture.ids.project}`,
          module: "projects",
          createdAt: now,
          updatedAt: now,
        },
        {
          _id: notificationIds.employeeModule,
          recipientRole: "employee",
          type: "project.workflow",
          title: `Project workflow ${fixture.tag}`,
          body: `MODULE-${fixture.tag}`,
          href: "/admin/projects",
          module: "projects",
          createdAt: now,
          updatedAt: now,
        },
        {
          _id: notificationIds.employeeOther,
          recipientRole: "employee",
          recipientUserId: fixture.ids.employeeContent,
          type: "blog.assigned",
          title: `Other employee ${fixture.tag}`,
          body: `OTHER-EMPLOYEE-${fixture.tag}`,
          href: "/admin/blog",
          module: "blog",
          createdAt: now,
          updatedAt: now,
        },
        {
          _id: notificationIds.employeeFinance,
          recipientRole: "employee",
          type: "invoice.unassigned",
          title: `Finance internal ${fixture.tag}`,
          body: `FINANCE-${fixture.tag}`,
          href: "/admin/invoices",
          module: "invoices",
          createdAt: now,
          updatedAt: now,
        },
      ]);
    });

    await loginViaApi(page, fixture.emails.employeeProjects, fixture.password, "employee");
    const employeeNotifications = await expectSuccess<{
      rows: Array<{ id: string; title: string; body?: string }>;
      unread: number;
    }>(await page.request.get("/api/admin/notifications?pageSize=20"));
    const employeeTitles = employeeNotifications.rows.map((row) => row.title);
    expect(employeeTitles).toContain(`Direct project ${fixture.tag}`);
    expect(employeeTitles).toContain(`Project workflow ${fixture.tag}`);
    expect(employeeTitles).not.toContain(`Admin security ${fixture.tag}`);
    expect(employeeTitles).not.toContain(`Other employee ${fixture.tag}`);
    expect(employeeTitles).not.toContain(`Finance internal ${fixture.tag}`);

    await expectSuccess(await mutateWithCsrf(page, "POST", "/api/admin/notifications/mark-all"));
    await withDb(async (db) => {
      const adminOnly = await db
        .collection("adminnotifications")
        .findOne({ _id: notificationIds.adminOnly });
      const employeeDirect = await db
        .collection("adminnotifications")
        .findOne({ _id: notificationIds.employeeDirect });
      expect(adminOnly?.readAt).toBeUndefined();
      expect(employeeDirect?.readAt).toBeInstanceOf(Date);
    });

    await clearBrowserSession(page);
    await loginViaApi(page, ADMIN_EMAIL, ADMIN_PASSWORD, "admin");
    const adminNotifications = await expectSuccess<{
      rows: Array<{ title: string; body?: string }>;
    }>(await page.request.get("/api/admin/notifications?pageSize=20"));
    const adminTitles = adminNotifications.rows.map((row) => row.title);
    expect(adminTitles).toContain(`Admin security ${fixture.tag}`);
    expect(adminTitles).not.toContain(`Direct project ${fixture.tag}`);
    expect(adminTitles).not.toContain(`Project workflow ${fixture.tag}`);
  } finally {
    await cleanupPhase3DFixture(fixture);
    await withDb(async (db) => {
      await db.collection("adminnotifications").deleteMany({
        _id: { $in: Object.values(notificationIds) },
      });
    });
  }
});

test("granular publish, assign, and delete actions are not authorized by generic POST access", async ({
  page,
}) => {
  const fixture = await seedPhase3DFixture("granular-actions");
  try {
    await loginViaApi(page, fixture.emails.employeeContent, fixture.password, "employee");
    await expectApiError(
      await mutateWithCsrf(page, "PATCH", `/api/admin/blog/${fixture.ids.blogPost}`, {
        status: "published",
        publishedAt: new Date().toISOString(),
      }),
      403,
    );

    await withDb(async (db) => {
      await db.collection("employeeaccesses").updateOne(
        { _id: fixture.ids.employeeContentAccess },
        {
          $set: {
            permissions: [
              { module: "dashboard", actions: ["view"] },
              { module: "blog", actions: ["view", "edit", "publish"] },
            ],
            updatedAt: new Date(),
          },
        },
      );
    });
    const published = await expectSuccess<{ status: string }>(
      await mutateWithCsrf(page, "PATCH", `/api/admin/blog/${fixture.ids.blogPost}`, {
        status: "published",
        publishedAt: new Date().toISOString(),
      }),
    );
    expect(published.status).toBe("published");

    await clearBrowserSession(page);
    await loginViaApi(page, fixture.emails.employeeSales, fixture.password, "employee");
    await expectApiError(
      await mutateWithCsrf(page, "POST", "/api/admin/leads/bulk", {
        ids: [fixture.ids.lead.toString()],
        delete: true,
      }),
      403,
    );
    const assigned = await expectSuccess<{ ok: true }>(
      await mutateWithCsrf(page, "POST", "/api/admin/leads/bulk", {
        ids: [fixture.ids.lead.toString()],
        patch: { assignedTo: fixture.ids.employeeSales.toString() },
      }),
    );
    expect(assigned.ok).toBe(true);
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("trusted-brand public API and marquee render active ordered brands safely", async ({
  page,
}) => {
  const fixture = await seedPhase3DFixture("trusted-brands");
  try {
    const brands = await expectSuccess<Array<{ id: string; name: string; active: boolean }>>(
      await page.request.get("/api/trusted-brands"),
    );
    expect(brands.map((brand) => brand.id)).toContain(fixture.ids.activeBrand.toString());
    expect(brands.map((brand) => brand.id)).not.toContain(fixture.ids.inactiveBrand.toString());

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    const marquee = page.locator(".trusted-logo-marquee");
    const track = page.locator(".trusted-logo-track");
    await expect(marquee).toBeVisible();
    const activeLogos = page.getByAltText(`Phase 3D active logo ${fixture.tag}`);
    expect(await activeLogos.count()).toBeGreaterThan(0);
    await expect(activeLogos.first()).toBeVisible();
    await expect(page.getByAltText(`Phase 3D inactive logo ${fixture.tag}`)).toHaveCount(0);

    const link = page
      .getByRole("link", {
        name: new RegExp(`Phase 3D Active ${escapeRegExp(fixture.tag)}`),
      })
      .first();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("rel", /noreferrer/);
    await expect(track).toHaveCSS("animation-name", /trusted-logo-marquee/);

    await marquee.hover();
    await expect(track).toHaveCSS("animation-play-state", "paused");
    await marquee.focus();
    await expect(track).toHaveCSS("animation-play-state", "paused");
    await expectNoHorizontalOverflow(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    await expect(page.locator(".trusted-logo-track")).toHaveCSS("animation-name", "none");
    await expectNoHorizontalOverflow(page);
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("responsive and accessibility checks cover Phase 3D surfaces", async ({ page }) => {
  test.slow();
  const fixture = await seedPhase3DFixture("responsive-a11y");
  try {
    for (const viewport of [
      { width: 320, height: 800 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await clearBrowserSession(page);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await waitForHydration(page);
      await expectNoHorizontalOverflow(page);

      await loginViaApi(page, fixture.emails.employeeProjects, fixture.password, "employee");
      await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
      await waitForAdminRouteReady(page);
      await expectNoHorizontalOverflow(page);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await clearBrowserSession(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    const publicA11y = await new AxeBuilder({ page }).include("header").analyze();
    expect(publicA11y.violations).toEqual([]);

    await loginViaApi(page, fixture.emails.employeeProjects, fixture.password, "employee");
    await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
    await waitForAdminRouteReady(page);
    const employeeA11y = await new AxeBuilder({ page })
      .include("nav[aria-label='Admin navigation']")
      .analyze();
    expect(employeeA11y.violations).toEqual([]);
  } finally {
    await cleanupPhase3DFixture(fixture);
  }
});

test("controlled API errors do not leak implementation details", async ({ page }) => {
  await loginViaApi(page, ADMIN_EMAIL, ADMIN_PASSWORD, "admin");
  const response = await page.request.get("/api/admin/projects/not-a-valid-id");
  await expectApiError(response, 404);
  const body = await response.text();
  expect(body).not.toMatch(/stack|mongodb|mongoose|C:\\|\/src\/|SESSION_SECRET|RAZORPAY/i);
});

async function assertRoleNavigation(browser: Browser, role: Role, email: string, password: string) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await installCleanStorage(page);
    await gotoPublicHome(page);
    await loginFromHeader(page, email, password);

    const header = page.locator("header");
    await expect(header.getByRole("button", { name: /^login$/i })).toHaveCount(0);
    await expect(header.getByRole("button", { name: /^signup$/i })).toHaveCount(0);
    await expect(header.getByRole("link", { name: /get a quote/i })).toHaveCount(0);

    if (role === "admin") {
      await expect(header.getByRole("link", { name: /admin dashboard/i })).toBeVisible();
      await expect(header.getByRole("link", { name: /client dashboard/i })).toHaveCount(0);
      await expect(header.getByRole("link", { name: /employee workspace/i })).toHaveCount(0);
    }
    if (role === "employee") {
      await expect(header.getByRole("link", { name: /employee workspace/i })).toBeVisible();
      await expect(header.getByRole("link", { name: /admin dashboard/i })).toHaveCount(0);
      await expect(header.getByRole("link", { name: /client dashboard/i })).toHaveCount(0);
    }
    if (role === "client") {
      await expect(header.getByRole("link", { name: /client dashboard/i })).toBeVisible();
      await header.getByRole("button", { name: /account/i }).click();
      await expect(page.getByRole("menuitem", { name: /my projects/i })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: /my invoices/i })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: /^support$/i })).toBeVisible();
      await page.keyboard.press("Escape");
    }

    await page.setViewportSize({ width: 375, height: 812 });
    const mobileMenu = await openMobileMenu(page);
    if (role === "admin") {
      await expect(mobileMenu.getByRole("link", { name: /admin dashboard/i })).toBeVisible();
    }
    if (role === "employee") {
      await expect(mobileMenu.getByRole("link", { name: /employee workspace/i })).toBeVisible();
    }
    if (role === "client") {
      await expect(mobileMenu.getByRole("link", { name: /client dashboard/i })).toBeVisible();
      await expect(mobileMenu.getByRole("link", { name: /my projects/i })).toBeVisible();
      await expect(mobileMenu.getByRole("link", { name: /my invoices/i })).toBeVisible();
      await expect(mobileMenu.getByRole("link", { name: /^support$/i })).toBeVisible();
    }
    await expect(mobileMenu.getByRole("link", { name: /get a quote/i })).toHaveCount(0);
    await closeMobileMenu(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await logoutFromHeader(page);
    await expectGuestHeader(page);
    await expect(header.getByRole("link", { name: /dashboard|workspace/i })).toHaveCount(0);
  } finally {
    await context.close();
  }
}

async function expectGuestHeader(page: Page) {
  await waitForHydration(page);
  const header = page.locator("header");
  await expect(header).toBeVisible({ timeout: 60_000 });
  const menuButton = await firstVisible(header.getByRole("button", { name: /open menu/i }));
  if (menuButton) {
    const mobileMenu = await openMobileMenu(page);
    await expect(mobileMenu.getByRole("button", { name: /^login$/i })).toBeVisible();
    await expect(mobileMenu.getByRole("button", { name: /^signup$/i })).toBeVisible();
    await expect(mobileMenu.getByRole("link", { name: /get a quote/i })).toBeVisible();
    await closeMobileMenu(page);
  } else {
    const loginButton = await requiredVisible(
      header.getByRole("button", { name: /^login$/i }),
      "desktop Login button",
    );
    await expect(loginButton).toBeVisible();
    await expect(header.getByRole("button", { name: /^signup$/i })).toBeVisible();
    await expect(header.getByRole("link", { name: /get a quote/i })).toBeVisible();
  }
  await expect(header.getByRole("link", { name: /admin dashboard/i })).toHaveCount(0);
  await expect(header.getByRole("link", { name: /client dashboard/i })).toHaveCount(0);
  await expect(header.getByRole("link", { name: /employee workspace/i })).toHaveCount(0);
}

async function gotoPublicHome(page: Page) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    if (await waitForAuthEntryPoint(page, 10_000)) {
      await waitForHydration(page);
      return;
    }
    await page.waitForTimeout(250);
  }

  await expect(page.locator("header")).toBeVisible({ timeout: 60_000 });
  await waitForHydration(page);
}

async function loginFromHeader(page: Page, email: string, password: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const entry = await waitForAuthEntryPoint(page, 10_000);
    if (entry?.kind === "login") {
      await entry.locator.click();
      await submitLoginDialog(page, email, password);
      return;
    }
    if (entry?.kind === "menu") {
      await entry.locator.click();
      const menu = page.getByRole("dialog", { name: /navigation/i });
      await expect(menu).toBeVisible();
      await menu.getByRole("button", { name: /^login$/i }).click();
      await submitLoginDialog(page, email, password);
      return;
    }

    await gotoPublicHome(page);
  }

  throw new Error(`Expected a visible Login button or mobile menu on ${page.url()}.`);
}

async function submitLoginDialog(page: Page, email: string, password: string) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Email").fill(email);
  await dialog.locator("#auth-login-password").fill(password);
  await dialog.getByRole("button", { name: /^sign in$/i }).click();
  await expect(dialog).toHaveCount(0);
}

async function waitForAuthEntryPoint(
  page: Page,
  timeoutMs = 60_000,
): Promise<AuthEntryPoint | null> {
  const deadline = Date.now() + timeoutMs;
  do {
    const header = page.locator("header");
    const loginButton = await firstVisible(header.getByRole("button", { name: /^login$/i }));
    if (loginButton) return { kind: "login", locator: loginButton };

    const menuButton = await firstVisible(header.getByRole("button", { name: /open menu/i }));
    if (menuButton) return { kind: "menu", locator: menuButton };

    await page.waitForTimeout(250);
  } while (Date.now() < deadline);

  return null;
}

async function logoutFromHeader(page: Page) {
  const accountButton = await requiredVisible(
    page.locator("header").getByRole("button", { name: /account/i }),
    "account menu button",
  );
  await accountButton.click();
  await page.getByRole("menuitem", { name: /^logout$/i }).click();
  await waitForHydration(page);
}

async function openMobileMenu(page: Page) {
  const menuButton = await requiredVisible(
    page.locator("header").getByRole("button", { name: /open menu/i }),
    "mobile menu button",
  );
  await menuButton.click();
  const menu = page.getByRole("dialog", { name: /navigation/i });
  await expect(menu).toBeVisible();
  return menu;
}

async function firstVisible(locator: Locator): Promise<Locator | null> {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index);
    if (await candidate.isVisible().catch(() => false)) return candidate;
  }
  return null;
}

async function requiredVisible(locator: Locator, label: string): Promise<Locator> {
  await expect
    .poll(async () => (await firstVisible(locator)) !== null, {
      message: `Expected a visible ${label}.`,
      timeout: 60_000,
    })
    .toBe(true);
  const visible = await firstVisible(locator);
  if (!visible) throw new Error(`Expected a visible ${label}.`);
  return visible;
}

async function closeMobileMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /navigation/i })).toHaveCount(0);
}

async function loginViaApi(page: Page, email: string, password: string, expectedRole: Role) {
  await expectSuccess(
    await mutateWithCsrf(page, "POST", "/api/auth/login", {
      email,
      password,
      expectedRole,
      remember: false,
    }),
  );
}

async function mutateWithCsrf(
  page: Page,
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  data: Record<string, unknown> = {},
): Promise<APIResponse> {
  const csrf = await expectSuccess<{ csrfToken: string }>(await page.request.get("/api/auth/csrf"));
  const options = { data, headers: { "x-csrf-token": csrf.csrfToken } };
  if (method === "POST") return page.request.post(path, options);
  if (method === "PATCH") return page.request.patch(path, options);
  return page.request.delete(path, options);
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

async function clearBrowserSession(page: Page) {
  await page.context().clearCookies();
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("growavro")) window.localStorage.removeItem(key);
    }
    window.sessionStorage.clear();
  });
}

async function seedPhase3DFixture(label: string): Promise<SeededFixture> {
  const tag = uniqueTag(label);
  const password = "Phase3dE2E!2345";
  const now = new Date();
  const dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const ids = {
    employeeProjects: new mongoose.Types.ObjectId(),
    employeeProjectsAccess: new mongoose.Types.ObjectId(),
    employeeContent: new mongoose.Types.ObjectId(),
    employeeContentAccess: new mongoose.Types.ObjectId(),
    employeeSales: new mongoose.Types.ObjectId(),
    employeeSalesAccess: new mongoose.Types.ObjectId(),
    clientUser: new mongoose.Types.ObjectId(),
    clientNoProfileUser: new mongoose.Types.ObjectId(),
    client: new mongoose.Types.ObjectId(),
    project: new mongoose.Types.ObjectId(),
    delivery: new mongoose.Types.ObjectId(),
    invoice: new mongoose.Types.ObjectId(),
    blogAuthor: new mongoose.Types.ObjectId(),
    blogCategory: new mongoose.Types.ObjectId(),
    blogPost: new mongoose.Types.ObjectId(),
    lead: new mongoose.Types.ObjectId(),
    activeBrand: new mongoose.Types.ObjectId(),
    inactiveBrand: new mongoose.Types.ObjectId(),
  };
  const emails = {
    employeeProjects: `${tag}-projects@growavro.test`,
    employeeContent: `${tag}-content@growavro.test`,
    employeeSales: `${tag}-sales@growavro.test`,
    client: `${tag}-client@growavro.test`,
    clientNoProfile: `${tag}-client-empty@growavro.test`,
  };
  const passwordHash = await bcrypt.hash(password, 12);

  await withDb(async (db) => {
    await db
      .collection("users")
      .insertMany([
        userDocument(ids.employeeProjects, emails.employeeProjects, passwordHash, "employee", tag),
        userDocument(ids.employeeContent, emails.employeeContent, passwordHash, "employee", tag),
        userDocument(ids.employeeSales, emails.employeeSales, passwordHash, "employee", tag),
        userDocument(ids.clientUser, emails.client, passwordHash, "client", tag),
        userDocument(ids.clientNoProfileUser, emails.clientNoProfile, passwordHash, "client", tag),
      ]);

    await db.collection("employeeaccesses").insertMany([
      employeeAccessDocument(
        ids.employeeProjectsAccess,
        ids.employeeProjects,
        "projects",
        PROJECTS_PRESET,
        tag,
      ),
      employeeAccessDocument(
        ids.employeeContentAccess,
        ids.employeeContent,
        "content",
        [
          { module: "dashboard", actions: ["view"] },
          { module: "blog", actions: ["view", "edit"] },
        ],
        tag,
      ),
      employeeAccessDocument(
        ids.employeeSalesAccess,
        ids.employeeSales,
        "sales",
        SALES_PRESET,
        tag,
      ),
    ]);

    await db.collection("clients").insertOne({
      _id: ids.client,
      name: `Phase 3D Client ${tag}`,
      company: `Phase 3D Client Co ${tag}`,
      email: emails.client,
      emailNormalized: emails.client,
      country: "India",
      status: "active",
      associatedUserId: ids.clientUser,
      projects: [ids.project],
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("projects").insertOne({
      _id: ids.project,
      title: `Phase 3D Project ${tag}`,
      slug: `phase3d-project-${tag}`,
      clientName: `Phase 3D Client ${tag}`,
      clientCompany: `Phase 3D Client Co ${tag}`,
      clientCountry: "India",
      industry: "SaaS",
      services: ["Website Development"],
      technologies: ["React", "MongoDB"],
      summary: "Phase 3D runtime project.",
      description: "Phase 3D runtime project.",
      challenge: "Verify employee and client access.",
      solution: "Seed deterministic E2E data.",
      features: ["RBAC", "Client portal"],
      results: [],
      startDate: now,
      expectedDeliveryDate: dueDate,
      status: "development",
      progress: 35,
      internalNotes: `INTERNAL-PROJECT-SECRET-${tag}`,
      clientNotes: `CLIENT-PROJECT-NOTE-${tag}`,
      featured: false,
      published: false,
      createdBy: ids.employeeProjects,
      updatedBy: ids.employeeProjects,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("deliveries").insertOne({
      _id: ids.delivery,
      projectId: ids.project,
      clientId: ids.clientUser,
      clientEmail: emails.client,
      overallProgress: 45,
      status: "in-review",
      readyForReview: true,
      milestones: [],
      files: [],
      revisionRequests: [],
      approvalActions: [],
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("invoices").insertOne({
      _id: ids.invoice,
      invoiceNumber: `P3D-${crypto.createHash("sha1").update(tag).digest("hex").slice(0, 10)}`,
      clientId: ids.client,
      projectId: ids.project,
      lineItems: [
        { description: "Phase 3D verification", quantity: 1, unitPrice: 300, amount: 300 },
      ],
      subtotal: 300,
      taxTotal: 0,
      discountTotal: 0,
      total: 300,
      amountPaid: 0,
      amountDue: 300,
      currency: "INR",
      status: "sent",
      issueDate: now,
      dueDate,
      billingDetails: {
        billingName: `Phase 3D Client ${tag}`,
        billingEmail: emails.client,
        company: `Phase 3D Client Co ${tag}`,
        country: "India",
      },
      notes: "Client-visible invoice note.",
      internalNotes: `INTERNAL-INVOICE-SECRET-${tag}`,
      createdBy: ids.employeeProjects,
      updatedBy: ids.employeeProjects,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("blogauthors").insertOne({
      _id: ids.blogAuthor,
      name: `Phase 3D Author ${tag}`,
      slug: `phase3d-author-${tag}`,
      jobTitle: "Editor",
      shortBio: "Phase 3D E2E author.",
      expertise: ["QA"],
      active: true,
      featured: false,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("blogcategories").insertOne({
      _id: ids.blogCategory,
      name: `Phase 3D Category ${tag}`,
      normalizedName: `phase 3d category ${tag}`,
      slug: `phase3d-category-${tag}`,
      published: true,
      displayOrder: 0,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("blogposts").insertOne({
      _id: ids.blogPost,
      title: `Phase 3D Blog ${tag}`,
      slug: `phase3d-blog-${tag}`,
      excerpt: "Phase 3D runtime verification blog excerpt with enough content.",
      content: [{ id: "intro", type: "paragraph", text: "Phase 3D runtime verification." }],
      authorId: ids.blogAuthor,
      categoryId: ids.blogCategory,
      tagIds: [],
      status: "draft",
      featured: false,
      indexable: true,
      readingTime: 1,
      keyTakeaways: [],
      faqs: [],
      relatedPostIds: [],
      createdBy: ids.employeeContent,
      updatedBy: ids.employeeContent,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("leads").insertOne({
      _id: ids.lead,
      name: `Phase 3D Lead ${tag}`,
      company: "Phase 3D Lead Co",
      email: `${tag}-lead@growavro.test`,
      emailNormalized: `${tag}-lead@growavro.test`,
      source: "manual",
      status: "new",
      tags: [],
      createdBy: ids.employeeSales,
      updatedBy: ids.employeeSales,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db
      .collection("trustedbrands")
      .insertMany([
        trustedBrandDocument(ids.activeBrand, tag, true, 1),
        trustedBrandDocument(ids.inactiveBrand, tag, false, 2),
      ]);
  });

  return { tag, password, ids, emails };
}

async function cleanupPhase3DFixture(fixture: SeededFixture) {
  await withDb(async (db) => {
    const userIds = [
      fixture.ids.employeeProjects,
      fixture.ids.employeeContent,
      fixture.ids.employeeSales,
      fixture.ids.clientUser,
      fixture.ids.clientNoProfileUser,
    ];
    await Promise.all([
      db.collection("sessions").deleteMany({ userId: { $in: userIds } }),
      db.collection("employeeaccesses").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("trustedbrands").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("auditlogs").deleteMany({
        $or: [
          { userId: { $in: userIds.map(String) } },
          { entityId: { $in: Object.values(fixture.ids).map(String) } },
        ],
      }),
      db.collection("adminnotifications").deleteMany({ body: { $regex: fixture.tag } }),
      db.collection("clientnotifications").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("supporttickets").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("payments").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("invoices").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("deliveries").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("projects").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("clients").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("blogposts").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("blogcategories").deleteMany({
        $or: [
          { e2eTestId: fixture.tag },
          { slug: `phase3d-category-${fixture.tag}` },
          { normalizedName: `phase 3d category ${fixture.tag}` },
        ],
      }),
      db.collection("blogauthors").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("leads").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("users").deleteMany({ e2eTestId: fixture.tag, e2eTestAccount: true }),
    ]);
  });
}

function userDocument(
  _id: mongoose.Types.ObjectId,
  email: string,
  passwordHash: string,
  role: Role,
  tag: string,
) {
  const now = new Date();
  return {
    _id,
    name:
      role === "employee"
        ? `Phase 3D Employee ${tag}`
        : role === "admin"
          ? `Phase 3D Admin ${tag}`
          : `Phase 3D Client ${tag}`,
    email,
    emailNormalized: email,
    passwordHash,
    role,
    authProviders: ["local"],
    emailVerified: true,
    status: "active",
    notificationPreferences: defaultNotificationPreferences(),
    e2eTestAccount: true,
    e2eTestId: tag,
    createdAt: now,
    updatedAt: now,
  };
}

function employeeAccessDocument(
  _id: mongoose.Types.ObjectId,
  userId: mongoose.Types.ObjectId,
  department: string,
  permissions: Array<{ module: string; actions: string[] }>,
  tag: string,
) {
  const now = new Date();
  return {
    _id,
    userId,
    department,
    permissions,
    active: true,
    createdBy: userId,
    updatedBy: userId,
    e2eTestId: tag,
    createdAt: now,
    updatedAt: now,
  };
}

function trustedBrandDocument(
  _id: mongoose.Types.ObjectId,
  tag: string,
  active: boolean,
  displayOrder: number,
) {
  const now = new Date();
  const status = active ? "active" : "inactive";
  return {
    _id,
    name: `Phase 3D ${active ? "Active" : "Inactive"} ${tag}`,
    nameNormalized: `phase3d-${status}-${tag}`,
    logoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 60'%3E%3Crect width='160' height='60' rx='8' fill='%2307111F'/%3E%3Ctext x='80' y='36' text-anchor='middle' font-size='18' fill='%2316A34A'%3EP3D%3C/text%3E%3C/svg%3E",
    websiteUrl: `https://example.com/${tag}/${status}`,
    altText: `Phase 3D ${status} logo ${tag}`,
    active,
    displayOrder,
    openInNewTab: true,
    createdBy: new mongoose.Types.ObjectId(),
    updatedBy: new mongoose.Types.ObjectId(),
    e2eTestId: tag,
    createdAt: now,
    updatedAt: now,
  };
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
    throw new Error("Phase 3D E2E DB helpers refuse NODE_ENV=production.");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("Phase 3D E2E DB helpers require an e2e/test database name.");
  }
}

function defaultNotificationPreferences() {
  return {
    projectUpdates: true,
    invoices: true,
    payments: true,
    maintenance: true,
    support: true,
    security: true,
    email: true,
  };
}

function uniqueTag(label: string): string {
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const random = Math.random().toString(36).slice(2, 8);
  return `phase3d-${safeLabel || "runtime"}-${Date.now().toString(36)}-${random}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
