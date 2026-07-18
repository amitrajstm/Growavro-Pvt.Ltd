import { expect, test, type Page } from "@playwright/test";
import {
  BACKEND_E2E_SKIP_MESSAGE,
  adminLogin,
  createService,
  hasAdminE2EConfig,
  installCleanStorage,
  waitForAdminRouteReady,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("legacy business localStorage keys are ignored by API-backed repositories", async ({
  page,
}) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

  await adminLogin(page);

  await page.evaluate(() => {
    window.localStorage.setItem(
      "growavro:services:v1",
      JSON.stringify([{ id: "legacy", title: "Legacy Local Service" }]),
    );
    window.localStorage.setItem(
      "growavro:projects:v1",
      JSON.stringify([{ id: "legacy", title: "Legacy Local Project" }]),
    );
    window.localStorage.setItem("growavro:deliveries:v0", JSON.stringify([{ old: true }]));
  });

  await page.goto("/admin/services", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByPlaceholder(/Search title/).fill("Legacy Local Service");
  await expect(page.getByText(/No services match your filters/i)).toBeVisible();

  await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByPlaceholder(/Search title/).fill("Legacy Local Project");
  await expect(page.getByText(/No projects match your filters/i)).toBeVisible();
});

test("refresh admin data cancel and confirm keep MongoDB records intact", async ({ page }) => {
  test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);
  test.setTimeout(90_000);

  await adminLogin(page);
  const { title } = await createService(page, "refresh");

  await clearToasts(page);
  await page.getByRole("button", { name: /account/i }).click();
  await page.getByRole("menuitem", { name: /refresh admin data/i }).click();
  await page.getByRole("button", { name: /cancel/i }).click();
  await page.goto("/admin/services", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByPlaceholder(/Search title/).fill(title);
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  await clearToasts(page);
  await page.getByRole("button", { name: /account/i }).click();
  await page.getByRole("menuitem", { name: /refresh admin data/i }).click();
  await page.getByRole("button", { name: /^Refresh$/ }).click();
  await expect(page.getByText("Admin data refreshed")).toBeVisible();

  await page.goto("/admin/services", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByPlaceholder(/Search title/).fill(title);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

async function clearToasts(page: Page) {
  await page
    .locator("[data-sonner-toast]")
    .evaluateAll((elements) => elements.forEach((element) => element.remove()))
    .catch(() => undefined);
}
