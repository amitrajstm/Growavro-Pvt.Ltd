import { expect, test, type Page } from "@playwright/test";
import { installCleanStorage, waitForHydration } from "./helpers";

type ErrorCapture = {
  consoleErrors: string[];
  pageErrors: string[];
};

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

function captureErrors(page: Page): ErrorCapture {
  const capture: ErrorCapture = { consoleErrors: [], pageErrors: [] };
  page.on("console", (message) => {
    if (message.type() === "error") capture.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => capture.pageErrors.push(error.message));
  return capture;
}

function assertNoHydrationFailures(capture: ErrorCapture): void {
  const allErrors = [...capture.consoleErrors, ...capture.pageErrors];
  expect(allErrors, "unexpected browser errors").toEqual([]);
  expect(
    allErrors.some((error) => /Content Security Policy|script-src|inline script/i.test(error)),
  ).toBe(false);
  expect(allErrors.some((error) => /Invariant failed/i.test(error))).toBe(false);
  expect(allErrors.some((error) => /hydration/i.test(error))).toBe(false);
}

async function clickServicesLink(page: Page): Promise<void> {
  const desktopServices = page
    .locator('nav a[href="/services"]')
    .filter({ hasText: "Services" })
    .first();

  if (await desktopServices.isVisible().catch(() => false)) {
    await desktopServices.click();
    return;
  }

  await page.getByRole("button", { name: /open menu/i }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Services" }).click();
}

test("homepage CSP allows TanStack hydration and client navigation", async ({ page }) => {
  const capture = captureErrors(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expect(page.locator("body")).toContainText("Growavro");
  await expect(page.locator("body")).not.toContainText("This page didn't load");

  const classBefore = (await page.locator("html").getAttribute("class")) ?? "";
  await page.getByRole("button", { name: /toggle theme/i }).click();
  await expect.poll(() => page.locator("html").getAttribute("class")).not.toBe(classBefore);

  await clickServicesLink(page);
  await expect(page).toHaveURL(/\/services$/);
  await waitForHydration(page);
  await expect(page.locator("body")).toContainText(/Services|service/i);
  await expect(page.locator("body")).not.toContainText("This page didn't load");

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForHydration(page);
  await expect(page.locator("body")).not.toContainText("This page didn't load");

  assertNoHydrationFailures(capture);
});

test("login routes hydrate without CSP violations", async ({ page }) => {
  const capture = captureErrors(page);

  for (const route of ["/admin/login", "/client/login"]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    await expect(page.locator("body")).not.toContainText("This page didn't load");
    await expect(page.getByLabel("Email").first()).toBeVisible();
    await expect(page.getByLabel("Password").first()).toBeVisible();
  }

  assertNoHydrationFailures(capture);
});
