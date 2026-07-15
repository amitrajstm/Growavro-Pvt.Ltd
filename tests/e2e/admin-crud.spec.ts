import { expect, test } from "@playwright/test";
import {
  BACKEND_E2E_SKIP_MESSAGE,
  adminLogin,
  createProject,
  createService,
  hasAdminE2EConfig,
  installCleanStorage,
  waitForHydration,
  waitForAdminRouteReady,
} from "./helpers";

test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
  await adminLogin(page);
});

test("services form validates, creates, persists, searches, and bulk deletes", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/admin/services/new");
  await page.getByRole("button", { name: /create service/i }).click();
  await expect(page.getByText("Title is required")).toBeVisible();

  await page.getByLabel(/Title/).fill("Runtime Service Validation");
  await page.getByLabel(/Slug/).fill("Bad Slug!");
  await page.getByLabel(/Category/).fill("Runtime QA");
  await page.getByLabel(/Short description/).fill("Runtime-created service validation copy.");
  await page.getByLabel(/Deliverables/).fill("Discovery");
  await page.getByLabel(/Benefits/).fill("Coverage");
  await page.getByRole("button", { name: /create service/i }).click();
  await expect(page.getByText("Lowercase letters, numbers, hyphens only")).toBeVisible();

  await page.getByLabel(/Slug/).fill("runtime-service-validation");
  await page.getByLabel(/SEO title/).fill("x".repeat(71));
  await page.getByRole("button", { name: /create service/i }).click();
  await expect(page.getByText("Keep under 70 characters")).toBeVisible();

  const { title } = await createService(page, "crud");
  await page.reload();
  await expect(page.getByLabel(/Title/)).toHaveValue(title);

  await page.goto("/admin/services", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  const serviceSearch = page.getByPlaceholder(/Search title/);
  await expect(serviceSearch).toBeEditable();
  await serviceSearch.fill(title, { timeout: 20_000 });
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.getByLabel(`Select ${title}`).filter({ visible: true }).click();
  await page.getByRole("button", { name: /^Delete$/ }).click();
  await expect(page.getByRole("alertdialog", { name: /Delete 1 service/i })).toBeVisible();
  await page.getByRole("button", { name: /cancel/i }).click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  await page.getByRole("button", { name: /^Delete$/ }).click();
  await page.getByRole("button", { name: /^Delete$/ }).click();
  await expect(page.getByText("1 service(s) deleted")).toBeVisible();
  await expect(page.getByText(/No services match your filters/i)).toBeVisible();
});

test("projects form validates, exports CSV, bulk status-updates, and bulk deletes", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/admin/projects/new", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByRole("button", { name: /create project/i }).click();
  await expect(page.getByText("Title required")).toBeVisible();

  await page.getByLabel(/Title/).fill("Runtime Project Validation");
  await page.getByLabel(/Slug/).fill("runtime-project-validation");
  await page.getByLabel(/Client name/).fill("Runtime Client");
  await page.getByLabel(/Start date/).fill("2026-08-01");
  await page.getByLabel(/Expected delivery/).fill("2026-07-01");
  await page.locator("#progress").fill("101");
  await page.getByLabel(/Live website URL/).fill("example.com");
  await page.getByRole("button", { name: /create project/i }).click();
  await expect(page.getByText("Cannot be earlier than start date")).toBeVisible();
  await expect(page.getByText("Must start with http:// or https://")).toBeVisible();

  const { title } = await createProject(page, "crud");
  await page.goto("/admin/projects", { waitUntil: "domcontentloaded" });
  await waitForAdminRouteReady(page);
  await page.getByPlaceholder(/Search title/).fill(title);
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /export csv/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^growavro-projects-\d{4}-\d{2}-\d{2}\.csv$/);

  await page.getByLabel(`Select ${title}`).filter({ visible: true }).click();
  await page.getByRole("combobox", { name: /set bulk project status/i }).click();
  await page.getByRole("option", { name: "Client Review" }).click();
  await expect(page.getByText("Status updated")).toBeVisible();
  await page.getByPlaceholder(/Search title/).fill(title);
  await expect(page.getByLabel("Status: Client Review").filter({ visible: true })).toBeVisible();

  await page.getByLabel(`Select ${title}`).filter({ visible: true }).click();
  await page.getByRole("button", { name: /^Delete$/ }).click();
  await page.getByRole("button", { name: /cancel/i }).click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.getByRole("button", { name: /^Delete$/ }).click();
  await page.getByRole("button", { name: /^Delete$/ }).click();
  await expect(page.getByText("1 project(s) deleted")).toBeVisible();
  await expect(page.getByText(/No projects match your filters/i)).toBeVisible();
});

test("delivery detail mutates milestones and validates mock file metadata", async ({ page }) => {
  const { title } = await createProject(page, "delivery");
  await page.goto("/admin/projects");
  await page.getByPlaceholder(/Search title/).fill(title);
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("link", { name: /delivery/i }).click();

  await expect(page.getByRole("heading", { name: new RegExp(`Delivery: ${title}`) })).toBeVisible();
  await page.getByLabel(/New milestone title/).fill("Runtime milestone");
  await page.getByRole("button", { name: /^Add$/ }).first().click();
  await expect(page.locator('input[value="Runtime milestone"]')).toBeVisible();

  await page.getByPlaceholder("filename.pdf").fill("malware.exe");
  await page.getByPlaceholder("Size KB").fill("100");
  await page.getByRole("button", { name: /^Add$/ }).last().click();
  await expect(
    page.getByText("File type is not allowed for mock delivery metadata."),
  ).toBeVisible();

  await page.getByPlaceholder("filename.pdf").fill("handover.pdf");
  await page.getByPlaceholder("Size KB").fill("26000");
  await page.getByRole("button", { name: /^Add$/ }).last().click();
  await expect(page.getByText("Max 25MB (simulation)")).toBeVisible();

  await page.getByPlaceholder("Size KB").fill("100");
  await page.getByRole("button", { name: /^Add$/ }).last().click();
  await expect(page.getByText("File added (mock)")).toBeVisible();
  await expect(page.getByText("handover.pdf")).toBeVisible();

  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem("growavro:deliveries:v1")))
    .toBeNull();
});
