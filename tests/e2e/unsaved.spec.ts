import { expect, test } from "@playwright/test";
import { adminLogin, clickAdminNavLink, createProject, installCleanStorage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
  await adminLogin(page);
});

test("service form blocks sidebar navigation and preserves values when staying", async ({
  page,
}) => {
  await page.goto("/admin/services/new");
  await page.getByLabel(/Title/).fill("Unsaved Service");
  await clickAdminNavLink(page, /Projects/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.getByRole("button", { name: /Stay/i }).click();
  await expect(page.getByLabel(/Title/)).toHaveValue("Unsaved Service");

  await clickAdminNavLink(page, /Projects/i);
  await page.getByRole("button", { name: /Leave/i }).click();
  await expect(page).toHaveURL(/\/admin\/projects/);
});

test("project form blocks sidebar navigation and clears blocker after submit", async ({ page }) => {
  await page.goto("/admin/projects/new");
  await page.getByLabel(/Title/).fill("Unsaved Project");
  await clickAdminNavLink(page, /Services/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.getByRole("button", { name: /Stay/i }).click();
  await expect(page.getByLabel(/Title/)).toHaveValue("Unsaved Project");

  await page.getByLabel(/Slug/).fill("unsaved-project");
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
  const { id } = await createProject(page, "unsaved-delivery");
  await page.goto(`/admin/deliveries/${id}`);

  await page.getByLabel("Deployment details").fill("Pending deployment note");
  await clickAdminNavLink(page, /Services/i);
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog", { name: /Leave this page/i })).toHaveCount(0);
  await expect(page.getByLabel("Deployment details")).toHaveValue("Pending deployment note");

  await clickAdminNavLink(page, /Services/i);
  await page.getByRole("button", { name: /Leave/i }).click();
  await expect(page).toHaveURL(/\/admin\/services/);
});
