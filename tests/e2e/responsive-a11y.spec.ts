import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  adminLogin,
  clickAdminNavLink,
  createProject,
  createService,
  expectNoHorizontalOverflow,
  installCleanStorage,
  openMobileNavigation,
  waitForHydration,
} from "./helpers";

const viewports = [
  { width: 320, height: 800 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("key admin screens do not overflow across requested viewports", async ({ page }) => {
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

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      if (route === "/admin/login") {
        await page.goto(route);
        await waitForHydration(page);
      } else {
        await page.goto(route);
        await waitForAdminRoute(page);
      }
      await expectNoHorizontalOverflow(page);
    }

    await page.goto("/admin/services/new");
    await waitForAdminRoute(page);
    await page.getByLabel(/Title/).fill(`Dialog ${viewport.width}`);
    if (viewport.width < 1024) await openMobileNavigation(page);
    await page.getByRole("link", { name: /Projects/i }).click();
    await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: /Leave/i }).click();
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin");
  await openMobileNavigation(page);
  await page.getByRole("link", { name: /Services/i }).click();
  await expect(page).toHaveURL(/\/admin\/services/);
  await expect(page.getByText("Admin navigation")).toHaveCount(0);

  await page.goto("/admin/services");
  await page.getByPlaceholder(/Search title/).fill(service.title);
  await expect(
    page.getByRole("link", { name: service.title }).filter({ visible: true }),
  ).toBeVisible();
  await page.goto("/admin/projects");
  await page.getByPlaceholder(/Search title/).fill(project.title);
  await expect(
    page.getByRole("link", { name: project.title }).filter({ visible: true }),
  ).toBeVisible();
});

test("axe checks major admin and dialog screens", async ({ page }) => {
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
    await page.goto(route);
    await waitForAdminRoute(page);
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations, `${route} axe violations`).toEqual([]);
  }

  await page.goto("/admin/services/new");
  await waitForAdminRoute(page);
  await page.getByLabel(/Title/).fill("A11y Dialog");
  await clickAdminNavLink(page, /Projects/i);
  const dialogResult = await new AxeBuilder({ page }).analyze();
  expect(dialogResult.violations, "unsaved dialog axe violations").toEqual([]);
});

async function waitForAdminRoute(page: Page) {
  await waitForHydration(page);
  await expect(page.getByRole("status", { name: /loading/i })).toHaveCount(0);
}
