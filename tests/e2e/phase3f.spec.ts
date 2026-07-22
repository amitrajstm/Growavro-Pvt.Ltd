import { expect, test, type APIResponse, type Page, type TestInfo } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BACKEND_E2E_SKIP_MESSAGE,
  hasAdminE2EConfig,
  waitForAdminRouteReady,
  waitForHydration,
} from "./helpers";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

interface WebsiteSettingsRecord {
  general: Record<string, unknown>;
  branding: Record<string, unknown>;
  socialProfiles: Record<string, unknown>;
  forms: Record<string, unknown>;
  footer: Record<string, unknown>;
  featureFlags: Record<string, unknown>;
  maintenanceMode: Record<string, unknown>;
  authentication: {
    localLoginEnabled: boolean;
    googleOAuthEnabled: boolean;
    linkedinOAuthEnabled: boolean;
    linkedinOAuthConfigured: boolean;
    linkedinOAuthAvailable: boolean;
  };
}

test("protected admin routes redirect unauthenticated visitors to the public homepage", async ({
  page,
}, testInfo) => {
  await page.goto(appUrl(testInfo, "/admin/team"), { waitUntil: "domcontentloaded" });
  await page.waitForURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"), {
    timeout: 60_000,
  });
  const url = new URL(page.url());
  expect(url.pathname).toBe("/");
  expect(url.searchParams.has("redirect")).toBe(false);
});

test("admin logout from protected route redirects to public homepage", async ({
  page,
}, testInfo) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await loginAdmin(page, testInfo, "/admin/team");
  await waitForAdminRouteReady(page);
  await logoutFromAdminShell(page);
  await expect(page).toHaveURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"));
  const session = await expectSuccess<{ user: unknown | null }>(
    await page.request.get(appUrl(testInfo, "/api/auth/me")),
  );
  expect(session.user).toBeNull();
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect(page).not.toHaveURL(/\/admin\/team/);
  await page.goto(appUrl(testInfo, "/admin/team"), { waitUntil: "domcontentloaded" });
  await page.waitForURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"), {
    timeout: 60_000,
  });
  const redirected = new URL(page.url());
  expect(redirected.pathname).toBe("/");
  expect(redirected.searchParams.has("redirect")).toBe(false);
});

test("disabled LinkedIn setting updates capabilities and blocks direct start", async ({
  page,
}, testInfo) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await loginAdmin(page, testInfo);
  const original = await expectSuccess<WebsiteSettingsRecord>(
    await page.request.get(appUrl(testInfo, "/api/admin/website-settings")),
  );
  try {
    const disabled = {
      ...original,
      authentication: { ...original.authentication, linkedinOAuthEnabled: false },
    };
    await mutateWithCsrf(page, testInfo, "PATCH", "/api/admin/website-settings", disabled);

    const capabilities = await expectSuccess<{ auth: { linkedin: boolean } }>(
      await page.request.get(appUrl(testInfo, "/api/capabilities")),
    );
    expect(capabilities.auth.linkedin).toBe(false);

    const start = await page.request.get(appUrl(testInfo, "/api/auth/linkedin"), {
      maxRedirects: 0,
    });
    expect(start.status()).not.toBe(302);
    expect(start.headers().location ?? "").not.toMatch(/linkedin\.com/i);
  } finally {
    await mutateWithCsrf(page, testInfo, "PATCH", "/api/admin/website-settings", original);
  }
});

function appUrl(testInfo: TestInfo, path: string): string {
  const baseURL =
    nonEmptyString(testInfo.project.use.baseURL) ??
    nonEmptyString(process.env.PLAYWRIGHT_BASE_URL) ??
    nonEmptyString(process.env.E2E_BASE_URL) ??
    "http://127.0.0.1:4173";
  return new URL(path, String(baseURL)).toString();
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

async function loginAdmin(page: Page, testInfo: TestInfo, redirect?: string) {
  const params = redirect ? `?redirect=${encodeURIComponent(redirect)}` : "";
  await page.goto(appUrl(testInfo, `/admin/login${params}`), { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("#password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  const expectedPath = redirect ?? "/admin";
  await page.waitForURL((url) => url.pathname.replace(/\/$/, "") === expectedPath, {
    timeout: 60_000,
    waitUntil: "domcontentloaded",
  });
}

async function logoutFromAdminShell(page: Page) {
  const accountButton = page.getByRole("button", { name: /account/i }).first();
  if (await accountButton.isVisible().catch(() => false)) {
    await accountButton.click();
    await page.getByRole("menuitem", { name: /^(logout|sign out)$/i }).click();
    return;
  }
  await page.getByRole("button", { name: /^logout$/i }).click();
}

async function mutateWithCsrf(
  page: Page,
  testInfo: TestInfo,
  method: "PATCH" | "POST" | "DELETE",
  url: string,
  data: Record<string, unknown>,
) {
  const csrf = await expectSuccess<{ csrfToken: string }>(
    await page.request.get(appUrl(testInfo, "/api/auth/csrf")),
  );
  const options = { data, headers: { "x-csrf-token": csrf.csrfToken } };
  if (method === "PATCH") return page.request.patch(appUrl(testInfo, url), options);
  if (method === "DELETE") return page.request.delete(appUrl(testInfo, url), options);
  return page.request.post(appUrl(testInfo, url), options);
}

async function expectSuccess<T>(response: APIResponse): Promise<T> {
  expect(response.ok()).toBeTruthy();
  const payload = (await response.json()) as ApiSuccess<T>;
  expect(payload.success).toBe(true);
  return payload.data;
}
