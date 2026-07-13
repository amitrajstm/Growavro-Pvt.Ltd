import { expect, test } from "@playwright/test";
import { adminLogin, installCleanStorage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("missing, malformed, and outdated repository keys recover to seed data without duplication", async ({
  page,
}) => {
  await adminLogin(page);
  await page.goto("/admin/services");
  await expect(page.getByRole("link", { name: /Website Development/i }).first()).toBeVisible();
  const initialServices = await page.locator("tbody tr").count();
  expect(initialServices).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.localStorage.removeItem("growavro:services:v1");
    window.localStorage.setItem("growavro:projects:v1", "{broken-json");
    window.localStorage.setItem("growavro:deliveries:v0", JSON.stringify([{ old: true }]));
  });

  await page.reload();
  await expect(page.getByRole("link", { name: /Website Development/i }).first()).toBeVisible();

  await page.goto("/admin/projects");
  await expect(
    page.getByRole("link", { name: /Urban Service Marketplace/i }).first(),
  ).toBeVisible();

  const servicesRaw = await page.evaluate(() =>
    window.localStorage.getItem("growavro:services:v1"),
  );
  const projectsRaw = await page.evaluate(() =>
    window.localStorage.getItem("growavro:projects:v1"),
  );
  expect(JSON.parse(servicesRaw ?? "[]").length).toBe(initialServices);
  expect(JSON.parse(projectsRaw ?? "[]").length).toBeGreaterThan(0);
});

test("reset demo data cancel preserves changes and confirm restores seed records", async ({
  page,
}) => {
  await adminLogin(page);
  await page.goto("/admin/services/new");
  await page.getByLabel(/Title/).fill("Reset Persistence Service");
  await page.getByLabel(/Slug/).fill("reset-persistence-service");
  await page.getByLabel(/Category/).fill("Runtime QA");
  await page.getByLabel(/Short description/).fill("Runtime-created service before reset.");
  await page.getByLabel(/Deliverables/).fill("One");
  await page.getByLabel(/Benefits/).fill("Two");
  await page.getByRole("button", { name: /create service/i }).click();

  await page.getByRole("button", { name: /account/i }).click();
  await page.getByRole("menuitem", { name: /reset demo data/i }).click();
  await page.getByRole("button", { name: /cancel/i }).click();
  await page.goto("/admin/services");
  await page.getByPlaceholder(/Search title/).fill("Reset Persistence Service");
  await expect(page.getByRole("link", { name: "Reset Persistence Service" })).toBeVisible();

  await page.getByRole("button", { name: /account/i }).click();
  await page.getByRole("menuitem", { name: /reset demo data/i }).click();
  await page.getByRole("button", { name: /^Reset$/ }).click();
  await page.goto("/admin/services");
  await page.getByPlaceholder(/Search title/).fill("Reset Persistence Service");
  await expect(page.getByText(/No services match your filters/i)).toBeVisible();
  await page.getByPlaceholder(/Search title/).fill("Website Development");
  await expect(page.getByRole("link", { name: /Website Development/i }).first()).toBeVisible();
});
