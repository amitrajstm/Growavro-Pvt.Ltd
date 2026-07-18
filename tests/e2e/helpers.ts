import { expect, type Page } from "@playwright/test";

export const ADMIN_EMAIL =
  readEnv("E2E_ADMIN_EMAIL") ?? readEnv("ADMIN_SEED_EMAIL") ?? "admin@growavro.com";
export const ADMIN_PASSWORD = readEnv("E2E_ADMIN_PASSWORD") ?? "";
export const CLIENT_EMAIL = readEnv("E2E_CLIENT_EMAIL") ?? "client@growavro.com";
export const CLIENT_PASSWORD = readEnv("E2E_CLIENT_PASSWORD") ?? "";
export const EMPLOYEE_EMAIL = readEnv("E2E_EMPLOYEE_EMAIL") ?? "employee@growavro.test";
export const EMPLOYEE_PASSWORD = readEnv("E2E_EMPLOYEE_PASSWORD") ?? "";
export const BACKEND_E2E_SKIP_MESSAGE =
  "Backend E2E auth requires a seeded admin and explicit E2E_ADMIN_PASSWORD.";
export const EMPLOYEE_E2E_SKIP_MESSAGE =
  "Phase 3D employee E2E requires E2E_EMPLOYEE_EMAIL and E2E_EMPLOYEE_PASSWORD.";

type Role = "admin" | "client" | "employee";

function readEnv(name: string): string | undefined {
  const value = process.env[name];
  return value?.trim() || undefined;
}

export function hasAdminE2EConfig() {
  if (process.env.REQUIRE_BACKEND_E2E === "true") return true;
  return Boolean(ADMIN_EMAIL && ADMIN_PASSWORD);
}

export function hasEmployeeE2EConfig() {
  return Boolean(EMPLOYEE_EMAIL && EMPLOYEE_PASSWORD);
}

export async function installCleanStorage(page: Page) {
  await page.addInitScript(() => {
    const cleanedKey = "growavro:e2e-cleaned-once";
    if (window.sessionStorage.getItem(cleanedKey)) return;
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("growavro")) window.localStorage.removeItem(key);
    }
    document.cookie = "sidebar_state=; Max-Age=0; path=/";
    window.sessionStorage.setItem(cleanedKey, "true");
  });
}

export async function clearDemoStorage(page: Page) {
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("growavro")) window.localStorage.removeItem(key);
    }
    document.cookie = "sidebar_state=; Max-Age=0; path=/";
  });
}

export async function installLegacyAuthSession(
  page: Page,
  role: Role = "admin",
  expiresOffsetMs = 60 * 60 * 1000,
) {
  const user =
    role === "admin"
      ? { id: "user_admin_1", name: "Growavro Admin", email: ADMIN_EMAIL, role }
      : role === "employee"
        ? { id: "user_employee_1", name: "Demo Employee", email: EMPLOYEE_EMAIL, role }
        : { id: "user_client_1", name: "Demo Client", email: CLIENT_EMAIL, role };
  await page.addInitScript(
    ({ session }) => {
      window.localStorage.setItem("growavro:auth-session:v1", JSON.stringify(session));
    },
    {
      session: {
        user,
        token: `legacy.${user.id}.e2e`,
        expiresAt: Date.now() + expiresOffsetMs,
      },
    },
  );
}

export async function installMalformedLegacyAuthSession(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("growavro:auth-session:v1", "{broken-json");
  });
}

export async function adminLogin(
  page: Page,
  options: { remember?: boolean; redirect?: string } = {},
) {
  const params = options.redirect ? `?redirect=${encodeURIComponent(options.redirect)}` : "";
  await page.goto(`/admin/login${params}`, { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("#password").fill(ADMIN_PASSWORD);
  const remember = page.getByRole("checkbox", { name: /remember me/i });
  const checked = await remember.isChecked();
  if (checked !== (options.remember ?? true)) {
    await remember.click();
  }
  await page.getByRole("button", { name: /sign in/i }).click();
  const expectedPath = normalizePath(options.redirect ?? "/admin");
  await page.waitForURL((url) => normalizePath(url.pathname) === expectedPath, {
    timeout: 60_000,
    waitUntil: "domcontentloaded",
  });
  if (expectedPath.startsWith("/admin") && expectedPath !== "/admin/login") {
    await waitForAdminRouteReady(page);
  }
}

export async function clientLogin(page: Page) {
  await page.goto("/client/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email").fill(CLIENT_EMAIL);
  await page.getByLabel("Password").fill(CLIENT_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

export async function createService(page: Page, suffix = Date.now().toString(36)) {
  const safeSuffix = uniqueRuntimeSuffix(suffix);
  const title = `Runtime Service ${safeSuffix}`;
  const slug = `runtime-service-${safeSuffix}`.toLowerCase();
  await page.goto("/admin/services/new", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByLabel(/^Title\b/).fill(title);
  await page.getByLabel(/^Slug\b/).fill(slug);
  await page.getByLabel(/Category/).fill("Runtime QA");
  await page
    .getByLabel(/Short description/)
    .fill("Runtime-created service used by the Playwright suite.");
  await page.getByLabel(/Full description/).fill("A deterministic backend service record.");
  await page.getByLabel(/Deliverables/).fill("Discovery\nImplementation");
  await page.getByLabel(/Benefits/).fill("Fast feedback\nReliable runtime coverage");
  await page.getByLabel(/Technologies/).fill("React, Playwright");
  await page.getByLabel(/Industries/).fill("SaaS");
  await page.getByRole("button", { name: /create service/i }).click();
  await expect(page).toHaveURL(/\/admin\/services\/.+\/edit/);
  return { title, slug };
}

export async function createProject(page: Page, suffix = Date.now().toString(36)) {
  const safeSuffix = uniqueRuntimeSuffix(suffix);
  const title = `Runtime Project ${safeSuffix}`;
  const slug = `runtime-project-${safeSuffix}`.toLowerCase();
  await page.goto("/admin/projects/new", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByLabel(/^Title\b/).fill(title);
  await page.getByLabel(/^Slug\b/).fill(slug);
  await page.getByLabel(/Client name/).fill("Runtime Client");
  await page.getByLabel(/Client company/).fill("Runtime Co");
  await page.getByLabel(/Client country/).fill("India");
  await page.getByLabel(/Industry/).fill("SaaS");
  await page.getByLabel(/Services/).fill("Website Development");
  await page.getByLabel(/Technologies/).fill("React, Vite");
  await page.getByLabel(/Short summary/).fill("Runtime-created project.");
  await page.getByLabel(/Business challenge/).fill("Need deterministic browser coverage.");
  await page.getByLabel(/Growavro solution/).fill("Build repeatable Playwright flows.");
  await page.getByLabel(/Features/).fill("Runtime tests\nMongoDB persistence");
  await page.getByLabel(/Full description/).fill("A deterministic backend project record.");
  await page.getByLabel(/Start date/).fill("2026-07-01");
  await page.getByLabel(/Expected delivery/).fill("2026-08-01");
  await page.locator("#progress").fill("25");
  await page.getByRole("button", { name: /create project/i }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/.+\/edit/);
  const pathParts = new URL(page.url()).pathname.split("/").filter(Boolean);
  const id = pathParts[pathParts.length - 2];
  return { title, slug, id };
}

export async function openMobileNavigation(page: Page) {
  await page.getByRole("button", { name: /open navigation/i }).click();
  await expect(page.getByText("Admin navigation")).toBeAttached();
}

export async function clickAdminNavLink(page: Page, name: RegExp) {
  const desktopLink = page
    .locator("aside nav[aria-label='Admin navigation'] a")
    .filter({ hasText: name })
    .first();

  if (await desktopLink.isVisible().catch(() => false)) {
    await desktopLink.click();
    return;
  }

  await openMobileNavigation(page);
  await page
    .getByRole("navigation", { name: /admin navigation/i })
    .getByRole("link", { name })
    .click();
}

export async function expectProtectedRedirect(page: Page, route: string) {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/admin\/login/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /sign in to your account/i })).toBeVisible();
}

export async function waitForHydration(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForFunction(
    () => {
      if (document.documentElement.dataset.growavroHydrated === "true") return true;
      const interactive = document.querySelector("form,button,a,input,textarea,select");
      return (
        !!interactive && Object.keys(interactive).some((key) => key.startsWith("__reactProps$"))
      );
    },
    undefined,
    { timeout: 60_000 },
  );
}

export async function waitForAdminRouteReady(page: Page) {
  await waitForHydration(page);
  await expect(page.getByRole("status", { name: /loading/i })).toHaveCount(0, {
    timeout: 60_000,
  });
}

export async function expectNoHorizontalOverflow(page: Page) {
  const { overflow, offenders } = await page.evaluate(() => {
    const root = document.documentElement;
    const width = Math.ceil(root.clientWidth);
    const overflow = Math.ceil(root.scrollWidth) - width;
    const offenders = Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const rightOverflow = Math.ceil(rect.right) - width;
        const leftOverflow = Math.ceil(-rect.left);
        const amount = Math.max(rightOverflow, leftOverflow, 0);
        return {
          amount,
          tag: element.tagName.toLowerCase(),
          className: element.className.toString().slice(0, 140),
          text: element.textContent?.trim().replace(/\s+/g, " ").slice(0, 100) ?? "",
        };
      })
      .filter((item) => item.amount > 1)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    return { overflow, offenders };
  });
  expect(
    overflow,
    `page-level horizontal overflow: ${JSON.stringify(offenders)}`,
  ).toBeLessThanOrEqual(1);
}

export async function expectNoConsoleErrors(page: Page, action: () => Promise<void>) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  await action();
  expect(errors).toEqual([]);
}

function normalizePath(pathname: string) {
  return pathname !== "/" ? pathname.replace(/\/$/, "") : pathname;
}

function uniqueRuntimeSuffix(label: string): string {
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const random = Math.random().toString(36).slice(2, 8);
  return `${safeLabel || "record"}-${Date.now().toString(36)}-${random}`;
}
