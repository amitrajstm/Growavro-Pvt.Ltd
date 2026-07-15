import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  BACKEND_E2E_SKIP_MESSAGE,
  adminLogin,
  clickAdminNavLink,
  createProject,
  createService,
  expectNoHorizontalOverflow,
  hasAdminE2EConfig,
  installCleanStorage,
  openMobileNavigation,
  waitForHydration,
  waitForAdminRouteReady,
} from "./helpers";

const viewports = [
  { width: 320, height: 800 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

const mobileViewportMaxWidth = 768;

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("key admin screens do not overflow across requested viewports", async ({ page }, testInfo) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  test.setTimeout(240_000);
  await adminLogin(page);
  const service = await createService(page, "responsive");
  const project = await createProject(page, "responsive");

  const routes = [
    "/admin/login",
    "/admin",
    "/admin/services",
    "/admin/services/new",
    "/admin/projects",
    "/admin/projects/new",
    "/admin/deliveries",
  ];

  const selectedViewports = viewports.filter((viewport) =>
    testInfo.project.name.includes("mobile")
      ? viewport.width <= mobileViewportMaxWidth
      : viewport.width > mobileViewportMaxWidth,
  );

  for (const viewport of selectedViewports) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      if (route === "/admin/login") {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await waitForHydration(page);
      } else {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await waitForAdminRoute(page);
      }
      await expectNoHorizontalOverflow(page);
    }

    await page.goto("/admin/services/new", { waitUntil: "domcontentloaded" });
    await waitForAdminRoute(page);
    await page.getByLabel(/Title/).fill(`Dialog ${viewport.width}`);
    if (viewport.width < 1024) await openMobileNavigation(page);
    await page.getByRole("link", { name: /Projects/i }).click();
    await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: /Leave/i }).click();
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await waitForAdminRoute(page);
  await openMobileNavigation(page);
  await page.getByRole("link", { name: /Services/i }).click();
  await expect(page).toHaveURL(/\/admin\/services/);
  await expect(page.getByText("Admin navigation")).toHaveCount(0);

  await page.goto("/admin/services", { waitUntil: "domcontentloaded" });
  await waitForAdminRoute(page);
  await page.getByPlaceholder(/Search title/).fill(service.title);
  await expect(
    page.getByRole("link", { name: service.title }).filter({ visible: true }),
  ).toBeVisible();
  await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
  await waitForAdminRoute(page);
  await page.getByPlaceholder(/Search title/).fill(project.title);
  await expect(
    page.getByRole("link", { name: project.title }).filter({ visible: true }),
  ).toBeVisible();
});

test("axe checks major admin and dialog screens", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  test.setTimeout(180_000);
  await adminLogin(page);
  const routes = [
    "/admin",
    "/admin/services",
    "/admin/services/new",
    "/admin/projects",
    "/admin/projects/new",
  ];

  for (const route of routes) {
    await gotoVerifiedAdminRoute(page, route);
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations, `${route} axe violations`).toEqual([]);
  }

  await gotoVerifiedAdminRoute(page, "/admin/services/new");
  await page.getByLabel(/Title/).fill("A11y Dialog");
  await clickAdminNavLink(page, /Projects/i);
  const dialogResult = await new AxeBuilder({ page }).analyze();
  expect(dialogResult.violations, "unsaved dialog axe violations").toEqual([]);
});

async function waitForAdminRoute(page: Page) {
  await waitForAdminRouteReady(page);
}

async function gotoVerifiedAdminRoute(page: Page, route: string) {
  const expectedPath = normalizePath(route);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await waitForAdminRoute(page);

    if (await isVerifiedAdminRoute(page, expectedPath)) return;

    const currentPath = normalizePath(new URL(page.url()).pathname);
    const loginFormVisible = await page
      .getByLabel("Email")
      .isVisible()
      .catch(() => false);
    if (currentPath === "/admin/login" && loginFormVisible) {
      await adminLogin(page, { redirect: route });
      if (await isVerifiedAdminRoute(page, expectedPath)) return;
    }
  }

  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${escapeRegExp(expectedPath)}\\/?$`));
}

async function isVerifiedAdminRoute(page: Page, expectedPath: string) {
  const currentPath = normalizePath(new URL(page.url()).pathname);
  if (currentPath !== expectedPath) return false;
  return (await page.locator("vite-error-overlay").count()) === 0;
}

function normalizePath(pathname: string) {
  return pathname !== "/" ? pathname.replace(/\/$/, "") : pathname;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
