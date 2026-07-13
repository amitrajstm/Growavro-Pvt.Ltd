import { expect, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  adminLogin,
  expectProtectedRedirect,
  installCleanStorage,
  setAuthSession,
  setMalformedSession,
  waitForHydration,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("admin login validates inputs, rejects bad credentials, toggles password visibility", async ({
  page,
}) => {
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
  await page.goto("/admin/services/new");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page).toHaveURL(/redirect=/);

  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("#password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/admin\/services\/new/);
  await expect(page.getByText(/Welcome back, Growavro Admin/i)).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/admin\/services\/new/);
  await expect(page.getByRole("heading", { name: /New service/i })).toBeVisible();
});

test("remember-me disabled does not survive a reload", async ({ page }) => {
  await adminLogin(page, { remember: false });
  await expect(page.getByText(/Welcome back/i)).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("expired and malformed sessions are removed without crashing", async ({ page }) => {
  await setAuthSession(page, "admin", -1000);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: /sign in to your account/i })).toBeVisible();

  const malformedPage = await page.context().newPage();
  await installCleanStorage(malformedPage);
  await setMalformedSession(malformedPage);
  await malformedPage.goto("/admin");
  await expect(malformedPage).toHaveURL(/\/admin\/login/);
  await expect(
    malformedPage.getByRole("heading", { name: /sign in to your account/i }),
  ).toBeVisible();
});

test("authenticated and role-based route guards behave without loops or flashes", async ({
  page,
}) => {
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

  const adminPage = await page.context().newPage();
  await installCleanStorage(adminPage);
  await setAuthSession(adminPage, "admin");
  await adminPage.goto("/admin/login");
  await expect(adminPage).toHaveURL(/\/admin$/);

  const clientPage = await page.context().newPage();
  await installCleanStorage(clientPage);
  await setAuthSession(clientPage, "client");
  await clientPage.goto("/admin");
  await expect(clientPage).toHaveURL(/\/unauthorized/);
});

test("logout clears the stored session", async ({ page }) => {
  await adminLogin(page);
  await page.getByRole("button", { name: /account/i }).click();
  await page.getByRole("menuitem", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.reload();
  await expect(page).toHaveURL(/\/admin\/login/);
});
