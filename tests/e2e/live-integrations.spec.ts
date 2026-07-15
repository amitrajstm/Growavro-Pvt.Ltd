import { expect, test } from "@playwright/test";

type ApiPayload<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: { code: string; message: string } };

type DetailedHealth = {
  status: string;
  checks: Record<string, Record<string, unknown>>;
};

test.skip(
  process.env.REQUIRE_LIVE_INTEGRATIONS !== "true",
  "Live integration E2E is opt-in and requires REQUIRE_LIVE_INTEGRATIONS=true.",
);

test("deployed health endpoints expose configured live integration status without secrets", async ({
  request,
}) => {
  const publicHealth = await request.get("/api/health");
  expect(publicHealth.ok()).toBe(true);
  const publicBody = await publicHealth.text();
  expect(publicBody).not.toMatch(/mongodb(\+srv)?:\/\/|smtp_password|razorpay_key_secret/i);

  const deploymentSecret = process.env.E2E_DEPLOYMENT_SECRET;
  test.skip(!deploymentSecret, "E2E_DEPLOYMENT_SECRET is required for detailed health checks.");

  for (const [name, path] of [
    ["database", "/api/health/database"],
    ["email", "/api/health/email"],
    ["media", "/api/health/media"],
    ["payment", "/api/health/payment"],
  ] as const) {
    const response = await request.get(path, {
      headers: { authorization: `Bearer ${deploymentSecret}` },
    });
    expect(response.status(), path).toBe(200);
    const payload = (await response.json()) as ApiPayload<DetailedHealth>;
    expect(payload.success).toBe(true);
    if (!payload.success) throw new Error(`Expected ${path} health success.`);
    expect(JSON.stringify(payload.data)).not.toMatch(
      /mongodb(\+srv)?:\/\/|smtp_password|razorpay_key_secret|cloudinary_api_secret/i,
    );
    expect(payload.data.checks[name]?.configured, path).toBe(true);
  }
});
