import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, installCleanStorage, waitForHydration } from "./helpers";

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("phase 1 public routes render without admin shell and keep SEO basics", async ({ page }) => {
  test.setTimeout(120_000);
  const validRoutes = [
    "/",
    "/services",
    "/services/website-development",
    "/projects",
    "/projects/urban-marketplace",
    "/blog",
    "/blog/aeo-vs-geo-vs-llmo",
    "/about",
    "/contact",
    "/get-quote",
    "/privacy-policy",
    "/terms-and-conditions",
    "/cookie-policy",
  ];

  for (const route of validRoutes) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await waitForHydration(page);
    await expect(page.locator("body")).toContainText("Growavro");
    await expect(page.getByText("Growavro Admin")).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    const canonicalCount = await page.locator('link[rel="canonical"]').count();
    expect(canonicalCount, `${route} canonical count`).toBeLessThanOrEqual(1);

    const ogUrlCount = await page.locator('meta[property="og:url"]').count();
    expect(ogUrlCount, `${route} og:url count`).toBeLessThanOrEqual(1);

    for (const script of await page.locator('script[type="application/ld+json"]').all()) {
      const body = await script.textContent();
      if (body) expect(() => JSON.parse(body)).not.toThrow();
    }
  }
});

test("invalid public dynamic routes and top-level unknown route show controlled not found", async ({
  page,
}) => {
  const invalidRoutes = [
    "/services/not-a-service",
    "/projects/not-a-project",
    "/blog/not-a-post",
    "/definitely-not-a-route",
  ];

  for (const route of invalidRoutes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: /not found|404/i }).first()).toBeVisible();
    await expect(page.getByText("Growavro Admin")).toHaveCount(0);
  }
});

test("contact validation, quote progress, legal last-updated copy, and theme persistence work", async ({
  page,
}) => {
  test.setTimeout(90_000);

  await page.goto("/contact");
  await page.getByRole("button", { name: /send message/i }).click();
  await expect(page.getByText(/required|valid email/i).first()).toBeVisible();

  await page.goto("/get-quote");
  await waitForHydration(page);
  await page.getByRole("button", { name: /Website Development/i }).click();
  await page.getByRole("button", { name: /next/i }).click();
  await page.reload();
  await expect(page.locator("body")).toContainText(/quote|project/i);

  for (const route of ["/privacy-policy", "/terms-and-conditions", "/cookie-policy"]) {
    await page.goto(route);
    await expect(page.getByText("Last updated: July 13, 2026")).toBeVisible();
    await expect(page.getByText(/reviewed by qualified legal counsel/i)).toBeVisible();
  }

  await page.goto("/");
  const themeToggle = page
    .getByRole("button", { name: /toggle theme|switch theme|theme/i })
    .first();
  await themeToggle.click();
  const className = await page.locator("html").getAttribute("class");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveClass(className ?? "");
});

test("robots and sitemap routes render expected text", async ({ page }) => {
  await page.goto("/robots.txt");
  await expect(page.locator("body")).toContainText("User-agent");

  await page.goto("/sitemap.xml");
  await expect(page.locator("body")).toContainText("<urlset");
});
