import { expect, test } from "@playwright/test";
import {
  BACKEND_E2E_SKIP_MESSAGE,
  adminLogin,
  clickAdminNavLink,
  createProject,
  hasAdminE2EConfig,
  installCleanStorage,
  waitForAdminRouteReady,
} from "./helpers";

test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
  await adminLogin(page);
});

test("service form blocks sidebar navigation and preserves values when staying", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/admin/services/new", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  const title = page.getByLabel(/^Title\b/);
  await expect(title).toBeEditable({ timeout: 60_000 });
  await title.fill("Unsaved Service");
  await clickAdminNavLink(page, /Projects/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.getByRole("button", { name: /Stay/i }).click();
  await expect(page.getByLabel(/Title/)).toHaveValue("Unsaved Service");

  await clickAdminNavLink(page, /Projects/i);
  await page.getByRole("button", { name: /Leave/i }).click();
  await expect(page).toHaveURL(/\/admin\/projects/);
});

test("project form blocks sidebar navigation and clears blocker after submit", async ({ page }) => {
  test.setTimeout(90_000);
  const suffix = `unsaved-project-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  await page.goto("/admin/projects/new", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  const title = page.getByLabel(/^Title\b/);
  await expect(title).toBeEditable({ timeout: 60_000 });
  await title.fill("Unsaved Project");
  await clickAdminNavLink(page, /Services/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.getByRole("button", { name: /Stay/i }).click();
  await expect(page.getByLabel(/Title/)).toHaveValue("Unsaved Project");

  await page.getByLabel(/Slug/).fill(suffix);
  await page.getByLabel(/Client name/).fill("Runtime Client");
  await page.getByLabel(/Start date/).fill("2026-07-01");
  await page.getByLabel(/Expected delivery/).fill("2026-08-01");
  await page.getByRole("button", { name: /create project/i }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/.+\/edit/);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toHaveCount(0);
});

test("delivery edit screen blocks navigation while local handover text is unsaved", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { id } = await createProject(page, "unsaved-delivery");
  await page.goto(`/admin/deliveries/${id}`, { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);

  const deploymentDetails = page.getByLabel("Deployment details");
  await expect(deploymentDetails).toBeEditable({ timeout: 60_000 });
  await deploymentDetails.fill("Pending deployment note");
  await clickAdminNavLink(page, /Services/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toHaveCount(0);
  await expect(page.getByLabel("Deployment details")).toHaveValue("Pending deployment note");

  await clickAdminNavLink(page, /Services/i);
  await page.getByRole("button", { name: /Leave/i }).click();
  await expect(page).toHaveURL(/\/admin\/services/);
});
