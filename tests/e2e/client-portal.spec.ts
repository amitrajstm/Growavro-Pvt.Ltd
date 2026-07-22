import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { expect, test, type APIResponse, type Page } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BACKEND_E2E_SKIP_MESSAGE,
  expectNoHorizontalOverflow,
  hasAdminE2EConfig,
  installCleanStorage,
  waitForHydration,
} from "./helpers";

type ApiPayload<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: { code: string; message: string } };

type ClientListResult<T> = {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
  unread?: number;
};

type SeededFixture = {
  tag: string;
  password: string;
  newPassword: string;
  clientEmail: string;
  otherClientEmail: string;
  ids: Record<
    | "user"
    | "otherUser"
    | "client"
    | "otherClient"
    | "project"
    | "otherProject"
    | "delivery"
    | "otherDelivery"
    | "invoice"
    | "draftInvoice"
    | "paidInvoice"
    | "otherInvoice"
    | "payment"
    | "pendingPayment"
    | "maintenancePlan"
    | "notification",
    mongoose.Types.ObjectId
  >;
  invoiceNumber: string;
  draftInvoiceNumber: string;
  paidInvoiceNumber: string;
  providerOrderId: string;
};

test.skip(!hasAdminE2EConfig(), BACKEND_E2E_SKIP_MESSAGE);

test.beforeEach(async ({ page }) => {
  await installCleanStorage(page);
});

test("client portal routes and APIs enforce ownership and hide private fields", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();
  const fixture = await seedClientPortalFixture(testInfo.title);

  try {
    const unauthenticated = await page.request.get("/api/client/dashboard");
    await expectApiError(unauthenticated, 401);

    await page.goto("/client/projects", { waitUntil: "domcontentloaded" });
    await page.waitForURL((url) => url.pathname === "/" && !url.searchParams.has("redirect"), {
      timeout: 60_000,
    });

    await loginViaApi(page, fixture.clientEmail, fixture.password, "client");
    await page.goto("/client", { waitUntil: "domcontentloaded" });
    await waitForClientRouteReady(page);
    await expect(page.getByRole("heading", { name: /^Dashboard$/ })).toBeVisible();
    await expect(page.getByRole("navigation", { name: /admin navigation/i })).toHaveCount(0);
    await expect(page.getByText(/Admin Dashboard/i)).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    try {
      await installCleanStorage(adminPage);
      await loginViaApi(adminPage, ADMIN_EMAIL, ADMIN_PASSWORD, "admin");
      const adminClientResponse = await adminPage.request.get("/api/client/dashboard");
      await expectApiError(adminClientResponse, 403);
    } finally {
      await adminContext.close();
    }

    const dashboard = await expectSuccess<{
      metrics: {
        activeProjects: number;
        pendingInvoices: number;
        paidInvoices: number;
        activeMaintenancePlans: number;
        openSupportTickets: number;
        unreadNotifications: number;
      };
      recentProjectUpdates: Array<{ title: string }>;
    }>(await page.request.get("/api/client/dashboard"));
    expect(dashboard.metrics).toMatchObject({
      activeProjects: 1,
      pendingInvoices: 1,
      paidInvoices: 1,
      activeMaintenancePlans: 1,
      openSupportTickets: 1,
      unreadNotifications: 1,
    });
    expect(dashboard.recentProjectUpdates.map((project) => project.title)).toEqual([
      `Client Portal Project ${fixture.tag}`,
    ]);

    const projects = await expectSuccess<ClientListResult<{ id: string; title: string }>>(
      await page.request.get("/api/client/projects"),
    );
    expect(projects.rows).toHaveLength(1);
    expect(projects.rows[0]?.id).toBe(fixture.ids.project.toString());

    const ownProject = await expectSuccess<{ project: Record<string, unknown> }>(
      await page.request.get(`/api/client/projects/${fixture.ids.project}`),
    );
    const ownProjectJson = JSON.stringify(ownProject);
    expect(ownProject.project.title).toBe(`Client Portal Project ${fixture.tag}`);
    expect(ownProjectJson).toContain(`CLIENT-PROJECT-NOTE-${fixture.tag}`);
    expect(ownProjectJson).not.toContain(`INTERNAL-PROJECT-SECRET-${fixture.tag}`);

    await expectApiError(
      await page.request.get(`/api/client/projects/${fixture.ids.otherProject}`),
      404,
    );

    const delivery = await expectSuccess<{
      milestones: Array<{ title: string }>;
      files: Array<{ name: string; downloadUrl?: string }>;
    }>(await page.request.get(`/api/client/deliveries/${fixture.ids.delivery}`));
    const deliveryJson = JSON.stringify(delivery);
    expect(delivery.milestones.map((milestone) => milestone.title)).toEqual([
      "Visible launch milestone",
    ]);
    expect(delivery.files.map((file) => file.name)).toEqual(["Launch handover.pdf"]);
    expect(delivery.files[0]?.downloadUrl).toBe("https://assets.example/handover.pdf");
    expect(deliveryJson).not.toContain("Hidden internal milestone");
    expect(deliveryJson).not.toContain("Private credentials.txt");
    expect(deliveryJson).not.toContain(`INTERNAL-DELIVERY-SECRET-${fixture.tag}`);

    await expectApiError(
      await page.request.get(`/api/client/deliveries/${fixture.ids.otherDelivery}`),
      404,
    );

    const invoice = await expectSuccess<{ invoice: Record<string, unknown> }>(
      await page.request.get(`/api/client/invoices/${fixture.ids.invoice}`),
    );
    const invoiceJson = JSON.stringify(invoice);
    expect(invoice.invoice.invoiceNumber).toBe(fixture.invoiceNumber);
    expect(invoice.invoice.status).toBe("viewed");
    expect(invoiceJson).not.toContain(`INTERNAL-INVOICE-SECRET-${fixture.tag}`);

    await withDb(async (db) => {
      const viewedInvoice = await db.collection("invoices").findOne({ _id: fixture.ids.invoice });
      expect(viewedInvoice?.status).toBe("viewed");
      expect(viewedInvoice?.viewedAt).toBeInstanceOf(Date);
    });

    await expectApiError(
      await page.request.get(`/api/client/invoices/${fixture.ids.draftInvoice}`),
      404,
    );
    await expectApiError(
      await page.request.get(`/api/client/invoices/${fixture.ids.otherInvoice}`),
      404,
    );

    const notifications = await expectSuccess<
      ClientListResult<{ id: string; title: string; readAt?: string }>
    >(await page.request.get("/api/client/notifications?status=unread"));
    expect(notifications.unread).toBe(1);
    expect(notifications.rows.map((row) => row.title)).toEqual([`Invoice issued ${fixture.tag}`]);
    const readNotification = await expectSuccess<{ readAt?: string }>(
      await mutateWithCsrf(page, "PATCH", `/api/client/notifications/${fixture.ids.notification}`),
    );
    expect(readNotification.readAt).toEqual(expect.any(String));
  } finally {
    await cleanupClientPortalFixture(fixture);
  }
});

test("client portal workflows handle revisions, approvals, support, profile, and security", async ({
  page,
}, testInfo) => {
  test.slow();
  const fixture = await seedClientPortalFixture(testInfo.title);

  try {
    await loginViaApi(page, fixture.clientEmail, fixture.password, "client");

    const revision = await expectSuccess<{
      readyForReview: boolean;
      revisionRequests: Array<{ category: string; status: string; attachments: unknown[] }>;
    }>(
      await mutateWithCsrf(
        page,
        "POST",
        `/api/client/deliveries/${fixture.ids.delivery}/revisions`,
        {
          category: `qa-${fixture.tag}`,
          description: "Please adjust the launch handover copy before final delivery.",
          priority: "high",
          attachments: [
            {
              name: "handover-comment.png",
              url: "https://assets.example/handover-comment.png",
              mimeType: "image/png",
              sizeBytes: 2048,
            },
          ],
        },
      ),
      201,
    );
    expect(revision.readyForReview).toBe(false);
    expect(revision.revisionRequests[0]).toMatchObject({
      category: `qa-${fixture.tag}`,
      status: "submitted",
    });

    await expectApiError(
      await mutateWithCsrf(
        page,
        "POST",
        `/api/client/deliveries/${fixture.ids.delivery}/approval`,
        {
          type: "final-approved",
          confirmFinal: false,
        },
      ),
      400,
    );

    const approval = await expectSuccess<{ finalApprovedAt?: string }>(
      await mutateWithCsrf(
        page,
        "POST",
        `/api/client/deliveries/${fixture.ids.delivery}/approval`,
        {
          type: "final-approved",
          confirmFinal: true,
          comment: "Approved for launch.",
        },
      ),
    );
    expect(approval.finalApprovedAt).toEqual(expect.any(String));

    await expectApiError(
      await mutateWithCsrf(
        page,
        "POST",
        `/api/client/deliveries/${fixture.ids.delivery}/approval`,
        {
          type: "final-approved",
          confirmFinal: true,
        },
      ),
      409,
    );

    const ticket = await expectSuccess<{
      id: string;
      subject: string;
      messages: Array<{ authorType: string; body: string }>;
    }>(
      await mutateWithCsrf(page, "POST", "/api/client/support", {
        subject: `Launch support ${fixture.tag}`,
        category: "launch",
        priority: "urgent",
        message: "Please review the launch checklist and confirm DNS readiness.",
        attachments: [
          {
            name: "dns-checklist.pdf",
            url: "https://assets.example/dns-checklist.pdf",
            mimeType: "application/pdf",
            sizeBytes: 4096,
          },
        ],
      }),
      201,
    );
    expect(ticket.subject).toBe(`Launch support ${fixture.tag}`);
    expect(ticket.messages[0]?.authorType).toBe("client");

    const ticketId = new mongoose.Types.ObjectId(ticket.id);
    await withDb(async (db) => {
      await db.collection("supporttickets").updateOne(
        { _id: ticketId },
        {
          $push: {
            messages: {
              $each: [
                {
                  authorType: "admin",
                  authorId: fixture.ids.user,
                  body: `Public admin response ${fixture.tag}`,
                  visibility: "client",
                  attachments: [],
                  createdAt: new Date(),
                },
                {
                  authorType: "admin",
                  authorId: fixture.ids.user,
                  body: `INTERNAL-SUPPORT-SECRET-${fixture.tag}`,
                  visibility: "internal",
                  attachments: [],
                  createdAt: new Date(),
                },
              ],
            },
          },
        },
      );
    });

    const ticketDetail = await expectSuccess<{ messages: Array<{ body: string }> }>(
      await page.request.get(`/api/client/support/${ticket.id}`),
    );
    const ticketJson = JSON.stringify(ticketDetail);
    expect(ticketJson).toContain(`Public admin response ${fixture.tag}`);
    expect(ticketJson).not.toContain(`INTERNAL-SUPPORT-SECRET-${fixture.tag}`);

    const repliedTicket = await expectSuccess<{ messages: Array<{ body: string }> }>(
      await mutateWithCsrf(page, "POST", `/api/client/support/${ticket.id}`, {
        message: "Thanks, we are ready to proceed.",
      }),
    );
    expect(repliedTicket.messages.map((message) => message.body)).toContain(
      "Thanks, we are ready to proceed.",
    );

    const closedTicket = await expectSuccess<{ status: string }>(
      await mutateWithCsrf(page, "PATCH", `/api/client/support/${ticket.id}`, { status: "closed" }),
    );
    expect(closedTicket.status).toBe("closed");
    const reopenedTicket = await expectSuccess<{ status: string }>(
      await mutateWithCsrf(page, "PATCH", `/api/client/support/${ticket.id}`, { status: "open" }),
    );
    expect(reopenedTicket.status).toBe("open");

    const maintenanceTicket = await expectSuccess<{ subject: string; category: string }>(
      await mutateWithCsrf(
        page,
        "POST",
        `/api/client/maintenance/${fixture.ids.maintenancePlan}/request`,
        {
          action: "upgrade",
          message: `Please review upgrade options for ${fixture.tag}.`,
        },
      ),
      201,
    );
    expect(maintenanceTicket).toMatchObject({
      subject: `Maintenance upgrade request: Care Plan ${fixture.tag}`,
      category: "maintenance-upgrade",
    });

    const profile = await expectSuccess<Record<string, unknown>>(
      await page.request.get("/api/client/profile"),
    );
    const updatedProfile = await expectSuccess<{ name: string; company?: string }>(
      await mutateWithCsrf(page, "PATCH", "/api/client/profile", {
        ...profile,
        name: `Updated Client ${fixture.tag}`,
        company: `Updated Company ${fixture.tag}`,
        preferredContactMethod: "whatsapp",
      }),
    );
    expect(updatedProfile).toMatchObject({
      name: `Updated Client ${fixture.tag}`,
      company: `Updated Company ${fixture.tag}`,
    });

    const extraSessionHash = crypto.randomBytes(16).toString("hex");
    await withDb(async (db) => {
      await db.collection("sessions").insertOne({
        userId: fixture.ids.user,
        tokenHash: extraSessionHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        revoked: false,
        e2eTestId: fixture.tag,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    await expectSuccess<{ ok: true }>(
      await mutateWithCsrf(page, "POST", "/api/client/security/password", {
        currentPassword: fixture.password,
        newPassword: fixture.newPassword,
      }),
    );

    await withDb(async (db) => {
      const user = await db.collection("users").findOne({ _id: fixture.ids.user });
      expect(await bcrypt.compare(fixture.newPassword, user?.passwordHash ?? "")).toBe(true);
      const extraSession = await db.collection("sessions").findOne({ tokenHash: extraSessionHash });
      expect(extraSession?.revoked).toBe(true);
      expect(extraSession?.revokedAt).toBeInstanceOf(Date);
    });

    await expectSuccess<{ ok: true }>(
      await mutateWithCsrf(page, "POST", "/api/client/security/account-deletion", {
        reason: `Retention review request ${fixture.tag}`,
        confirmation: "REQUEST DELETION",
      }),
    );

    await withDb(async (db) => {
      const user = await db.collection("users").findOne({ _id: fixture.ids.user });
      expect(user?.accountDeletionRequestedAt).toBeInstanceOf(Date);
      const adminNotification = await db.collection("adminnotifications").findOne({
        type: "client.account_deletion_requested",
        createdBy: fixture.ids.user,
      });
      expect(adminNotification?.body).toBe(`Retention review request ${fixture.tag}`);
    });
  } finally {
    await cleanupClientPortalFixture(fixture);
  }
});

test("Razorpay verification and webhook processing use signed fixtures when secrets exist", async ({
  page,
}, testInfo) => {
  test.skip(
    !process.env.RAZORPAY_KEY_SECRET || !process.env.RAZORPAY_WEBHOOK_SECRET,
    "Razorpay signed-fixture E2E requires RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET.",
  );

  const fixture = await seedClientPortalFixture(testInfo.title);
  const paymentId = `pay_${fixture.tag.replace(/[^a-z0-9]/gi, "_")}`;

  try {
    await loginViaApi(page, fixture.clientEmail, fixture.password, "client");

    const paymentSignature = hmacSha256(
      `${fixture.providerOrderId}|${paymentId}`,
      process.env.RAZORPAY_KEY_SECRET!,
    );
    const verifiedPayment = await expectSuccess<{ status: string; providerTransactionId?: string }>(
      await mutateWithCsrf(page, "POST", "/api/client/payments/verify", {
        invoiceId: fixture.ids.invoice.toString(),
        razorpayOrderId: fixture.providerOrderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: paymentSignature,
      }),
    );
    expect(verifiedPayment).toMatchObject({
      status: "processing",
      providerTransactionId: paymentId,
    });

    const rawBody = JSON.stringify({
      event: "payment.captured",
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: {
            id: paymentId,
            order_id: fixture.providerOrderId,
            amount: 128000,
            currency: "INR",
          },
        },
      },
    });

    const unsignedWebhook = await page.request.post("/api/payments/razorpay/webhook", {
      data: rawBody,
      headers: { "content-type": "application/json" },
    });
    await expectApiError(unsignedWebhook, 403);

    const webhookSignature = hmacSha256(rawBody, process.env.RAZORPAY_WEBHOOK_SECRET!);
    const signedWebhook = await page.request.post("/api/payments/razorpay/webhook", {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": webhookSignature,
      },
    });
    await expectSuccess(signedWebhook);

    const duplicateWebhook = await page.request.post("/api/payments/razorpay/webhook", {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": webhookSignature,
      },
    });
    const duplicateResult = await expectSuccess<{ duplicate?: boolean }>(duplicateWebhook);
    expect(duplicateResult.duplicate).toBe(true);

    await withDb(async (db) => {
      const invoice = await db.collection("invoices").findOne({ _id: fixture.ids.invoice });
      expect(invoice).toMatchObject({ status: "paid", amountDue: 0, amountPaid: 1280 });

      const payment = await db.collection("payments").findOne({ _id: fixture.ids.pendingPayment });
      expect(payment).toMatchObject({
        status: "paid",
        providerOrderId: fixture.providerOrderId,
        providerTransactionId: paymentId,
      });

      const webhookEvents = await db
        .collection("paymentwebhookevents")
        .countDocuments({ "payloadSummary.orderId": fixture.providerOrderId });
      expect(webhookEvents).toBe(1);
    });
  } finally {
    await cleanupClientPortalFixture(fixture);
  }
});

async function loginViaApi(
  page: Page,
  email: string,
  password: string,
  expectedRole: "admin" | "client",
) {
  await expectSuccess(
    await mutateWithCsrf(page, "POST", "/api/auth/login", {
      email,
      password,
      expectedRole,
      remember: false,
    }),
  );
}

async function mutateWithCsrf(
  page: Page,
  method: "POST" | "PATCH",
  path: string,
  data: Record<string, unknown> = {},
): Promise<APIResponse> {
  const csrf = await expectSuccess<{ csrfToken: string }>(await page.request.get("/api/auth/csrf"));
  const options = { data, headers: { "x-csrf-token": csrf.csrfToken } };
  return method === "POST" ? page.request.post(path, options) : page.request.patch(path, options);
}

async function expectSuccess<T>(response: APIResponse, status = 200): Promise<T> {
  expect(response.status()).toBe(status);
  const payload = (await response.json()) as ApiPayload<T>;
  expect(payload.success).toBe(true);
  if (!payload.success) throw new Error("Expected successful API response.");
  return payload.data;
}

async function expectApiError(response: APIResponse, status: number): Promise<void> {
  expect(response.status()).toBe(status);
  const payload = (await response.json()) as ApiPayload<unknown>;
  expect(payload.success).toBe(false);
}

async function waitForClientRouteReady(page: Page) {
  await waitForHydration(page);
  await expect(page.getByRole("status", { name: /loading/i })).toHaveCount(0, {
    timeout: 60_000,
  });
}

async function seedClientPortalFixture(label: string): Promise<SeededFixture> {
  const tag = uniqueTag(label);
  const password = "ClientPortal1!";
  const newPassword = "ClientPortal2!";
  const clientEmail = `${tag}-client@growavro.test`;
  const otherClientEmail = `${tag}-other@growavro.test`;
  const now = new Date();
  const in7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const in14 = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const in30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const ids = {
    user: new mongoose.Types.ObjectId(),
    otherUser: new mongoose.Types.ObjectId(),
    client: new mongoose.Types.ObjectId(),
    otherClient: new mongoose.Types.ObjectId(),
    project: new mongoose.Types.ObjectId(),
    otherProject: new mongoose.Types.ObjectId(),
    delivery: new mongoose.Types.ObjectId(),
    otherDelivery: new mongoose.Types.ObjectId(),
    invoice: new mongoose.Types.ObjectId(),
    draftInvoice: new mongoose.Types.ObjectId(),
    paidInvoice: new mongoose.Types.ObjectId(),
    otherInvoice: new mongoose.Types.ObjectId(),
    payment: new mongoose.Types.ObjectId(),
    pendingPayment: new mongoose.Types.ObjectId(),
    maintenancePlan: new mongoose.Types.ObjectId(),
    notification: new mongoose.Types.ObjectId(),
  };
  const invoiceToken = crypto
    .createHash("sha256")
    .update(tag)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  const invoiceNumber = `E2E-${invoiceToken}`;
  const draftInvoiceNumber = `E2ED-${invoiceToken}`;
  const paidInvoiceNumber = `E2EP-${invoiceToken}`;
  const providerOrderId = `order_${tag.replace(/[^a-z0-9]/gi, "_")}`;

  await withDb(async (db) => {
    await db.collection("users").insertMany([
      {
        _id: ids.user,
        name: `Client Portal User ${tag}`,
        email: clientEmail,
        emailNormalized: clientEmail,
        passwordHash: await bcrypt.hash(password, 12),
        role: "client",
        authProviders: ["local"],
        emailVerified: true,
        status: "active",
        company: `Client Company ${tag}`,
        country: "India",
        preferredContactMethod: "email",
        notificationPreferences: defaultNotificationPreferences(),
        e2eTestAccount: true,
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: ids.otherUser,
        name: `Other Client User ${tag}`,
        email: otherClientEmail,
        emailNormalized: otherClientEmail,
        passwordHash: await bcrypt.hash(password, 12),
        role: "client",
        authProviders: ["local"],
        emailVerified: true,
        status: "active",
        e2eTestAccount: true,
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.collection("projects").insertMany([
      projectDocument({
        _id: ids.project,
        tag,
        title: `Client Portal Project ${tag}`,
        slug: `client-portal-project-${tag}`,
        clientName: `Client Portal User ${tag}`,
        clientCompany: `Client Company ${tag}`,
        progress: 60,
        internalNotes: `INTERNAL-PROJECT-SECRET-${tag}`,
        clientNotes: `CLIENT-PROJECT-NOTE-${tag}`,
        startDate: now,
        expectedDeliveryDate: in30,
      }),
      projectDocument({
        _id: ids.otherProject,
        tag,
        title: `Other Client Project ${tag}`,
        slug: `other-client-project-${tag}`,
        clientName: `Other Client User ${tag}`,
        clientCompany: `Other Company ${tag}`,
        progress: 40,
        internalNotes: `OTHER-INTERNAL-PROJECT-SECRET-${tag}`,
        clientNotes: `OTHER-CLIENT-NOTE-${tag}`,
        startDate: now,
        expectedDeliveryDate: in30,
      }),
    ]);

    await db.collection("clients").insertMany([
      {
        _id: ids.client,
        name: `Client Portal User ${tag}`,
        company: `Client Company ${tag}`,
        email: clientEmail,
        emailNormalized: clientEmail,
        country: "India",
        status: "active",
        associatedUserId: ids.user,
        projects: [ids.project],
        maintenancePlans: [ids.maintenancePlan],
        notes: [{ body: `INTERNAL-CLIENT-NOTE-${tag}`, createdAt: now }],
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: ids.otherClient,
        name: `Other Client User ${tag}`,
        company: `Other Company ${tag}`,
        email: otherClientEmail,
        emailNormalized: otherClientEmail,
        country: "India",
        status: "active",
        associatedUserId: ids.otherUser,
        projects: [ids.otherProject],
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.collection("deliveries").insertMany([
      deliveryDocument({
        _id: ids.delivery,
        tag,
        projectId: ids.project,
        clientUserId: ids.user,
        clientEmail,
      }),
      deliveryDocument({
        _id: ids.otherDelivery,
        tag,
        projectId: ids.otherProject,
        clientUserId: ids.otherUser,
        clientEmail: otherClientEmail,
      }),
    ]);

    await db.collection("invoices").insertMany([
      invoiceDocument({
        _id: ids.invoice,
        invoiceNumber,
        clientId: ids.client,
        projectId: ids.project,
        status: "sent",
        total: 1280,
        amountPaid: 0,
        amountDue: 1280,
        tag,
        createdBy: ids.user,
        issueDate: now,
        dueDate: in14,
      }),
      invoiceDocument({
        _id: ids.draftInvoice,
        invoiceNumber: draftInvoiceNumber,
        clientId: ids.client,
        projectId: ids.project,
        status: "draft",
        total: 500,
        amountPaid: 0,
        amountDue: 500,
        tag,
        createdBy: ids.user,
        issueDate: now,
        dueDate: in14,
      }),
      invoiceDocument({
        _id: ids.paidInvoice,
        invoiceNumber: paidInvoiceNumber,
        clientId: ids.client,
        projectId: ids.project,
        status: "paid",
        total: 300,
        amountPaid: 300,
        amountDue: 0,
        tag,
        createdBy: ids.user,
        issueDate: now,
        dueDate: in7,
        paidAt: now,
      }),
      invoiceDocument({
        _id: ids.otherInvoice,
        invoiceNumber: `E2EO-${invoiceToken}`,
        clientId: ids.otherClient,
        projectId: ids.otherProject,
        status: "sent",
        total: 900,
        amountPaid: 0,
        amountDue: 900,
        tag,
        createdBy: ids.otherUser,
        issueDate: now,
        dueDate: in14,
      }),
    ]);

    await db.collection("payments").insertMany([
      {
        _id: ids.payment,
        clientId: ids.client,
        projectId: ids.project,
        invoiceId: ids.paidInvoice,
        amount: 300,
        currency: "INR",
        method: "razorpay",
        provider: "razorpay",
        providerOrderId: `order_paid_${tag}`,
        providerTransactionId: `pay_paid_${tag}`,
        status: "paid",
        paidAt: now,
        recordedBy: ids.user,
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: ids.pendingPayment,
        clientId: ids.client,
        projectId: ids.project,
        invoiceId: ids.invoice,
        amount: 1280,
        currency: "INR",
        method: "razorpay",
        provider: "razorpay",
        providerOrderId,
        status: "pending",
        recordedBy: ids.user,
        idempotencyKey: `e2e-${tag}`,
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.collection("maintenanceplans").insertOne({
      _id: ids.maintenancePlan,
      name: `Care Plan ${tag}`,
      clientId: ids.client,
      projectId: ids.project,
      description: "Client-visible maintenance coverage.",
      includedServices: ["Uptime monitoring", "Security updates"],
      billingCycle: "monthly",
      amount: 250,
      currency: "INR",
      startDate: now,
      renewalDate: in30,
      status: "active",
      supportHours: "10 hours",
      responseSla: "1 business day",
      internalNotes: `INTERNAL-MAINTENANCE-SECRET-${tag}`,
      clientNotes: `CLIENT-MAINTENANCE-NOTE-${tag}`,
      invoiceIds: [ids.invoice, ids.paidInvoice],
      paymentIds: [ids.payment],
      createdBy: ids.user,
      updatedBy: ids.user,
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("supporttickets").insertOne({
      _id: new mongoose.Types.ObjectId(),
      clientId: ids.client,
      userId: ids.user,
      projectId: ids.project,
      subject: `Existing support ${tag}`,
      category: "launch",
      priority: "normal",
      status: "open",
      messages: [
        {
          authorType: "client",
          authorId: ids.user,
          body: "Existing client-visible support message.",
          visibility: "client",
          attachments: [],
          createdAt: now,
        },
      ],
      attachments: [],
      e2eTestId: tag,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("clientnotifications").insertMany([
      {
        _id: ids.notification,
        clientId: ids.client,
        userId: ids.user,
        recipientUserId: ids.user,
        recipientRole: "client",
        module: "invoices",
        type: "invoice-issued",
        title: `Invoice issued ${tag}`,
        body: invoiceNumber,
        href: `/client/invoices/${ids.invoice}`,
        entityType: "Invoice",
        entityId: ids.invoice,
        emailStatus: "queued",
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        clientId: ids.client,
        userId: ids.otherUser,
        recipientUserId: ids.otherUser,
        recipientRole: "client",
        module: "support",
        type: "support-ticket-reply",
        title: `Wrong user notification ${tag}`,
        body: `WRONG-USER-${tag}`,
        href: "/client/support",
        entityType: "SupportTicket",
        entityId: new mongoose.Types.ObjectId(),
        emailStatus: "queued",
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        clientId: ids.otherClient,
        userId: ids.otherUser,
        recipientUserId: ids.otherUser,
        recipientRole: "client",
        module: "payments",
        type: "payment-received",
        title: `Other client notification ${tag}`,
        body: `OTHER-CLIENT-${tag}`,
        href: "/client/payments",
        entityType: "Payment",
        entityId: new mongoose.Types.ObjectId(),
        emailStatus: "queued",
        e2eTestId: tag,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  });

  return {
    tag,
    password,
    newPassword,
    clientEmail,
    otherClientEmail,
    ids,
    invoiceNumber,
    draftInvoiceNumber,
    paidInvoiceNumber,
    providerOrderId,
  };
}

async function cleanupClientPortalFixture(fixture: SeededFixture): Promise<void> {
  await withDb(async (db) => {
    await Promise.all([
      db.collection("paymentwebhookevents").deleteMany({
        $or: [
          { "payloadSummary.orderId": fixture.providerOrderId },
          { eventId: { $regex: fixture.providerOrderId } },
        ],
      }),
      db.collection("auditlogs").deleteMany({
        $or: [
          { userId: fixture.ids.user.toString() },
          { entityId: { $in: Object.values(fixture.ids).map((value) => value.toString()) } },
        ],
      }),
      db.collection("adminnotifications").deleteMany({
        $or: [
          { createdBy: fixture.ids.user.toString() },
          { body: { $regex: fixture.tag } },
          { href: { $regex: fixture.ids.project.toString() } },
          { href: { $regex: fixture.ids.maintenancePlan.toString() } },
        ],
      }),
      db.collection("clientnotifications").deleteMany({
        $or: [{ e2eTestId: fixture.tag }, { clientId: fixture.ids.client }],
      }),
      db.collection("supporttickets").deleteMany({
        $or: [{ e2eTestId: fixture.tag }, { clientId: fixture.ids.client }],
      }),
      db.collection("maintenanceplans").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("payments").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("invoices").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("deliveries").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("projects").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("clients").deleteMany({ e2eTestId: fixture.tag }),
      db.collection("sessions").deleteMany({
        $or: [
          { e2eTestId: fixture.tag },
          { userId: { $in: [fixture.ids.user, fixture.ids.otherUser] } },
        ],
      }),
      db.collection("users").deleteMany({ e2eTestId: fixture.tag }),
    ]);
  });
}

function projectDocument(input: {
  _id: mongoose.Types.ObjectId;
  tag: string;
  title: string;
  slug: string;
  clientName: string;
  clientCompany: string;
  progress: number;
  internalNotes: string;
  clientNotes: string;
  startDate: Date;
  expectedDeliveryDate: Date;
}) {
  return {
    _id: input._id,
    title: input.title,
    slug: input.slug,
    clientName: input.clientName,
    clientCompany: input.clientCompany,
    clientCountry: "India",
    industry: "SaaS",
    services: ["Website Development"],
    technologies: ["React", "MongoDB"],
    summary: "Client portal E2E project.",
    description: "Client-visible project scope.",
    challenge: "Client-visible challenge.",
    solution: "Client-visible solution.",
    features: ["Client portal", "Secure delivery"],
    results: [],
    startDate: input.startDate,
    expectedDeliveryDate: input.expectedDeliveryDate,
    status: "development",
    progress: input.progress,
    liveUrl: "https://example.com",
    internalNotes: input.internalNotes,
    clientNotes: input.clientNotes,
    featured: false,
    published: false,
    e2eTestId: input.tag,
    createdAt: input.startDate,
    updatedAt: new Date(),
  };
}

function deliveryDocument(input: {
  _id: mongoose.Types.ObjectId;
  tag: string;
  projectId: mongoose.Types.ObjectId;
  clientUserId: mongoose.Types.ObjectId;
  clientEmail: string;
}) {
  const now = new Date();
  return {
    _id: input._id,
    projectId: input.projectId,
    clientId: input.clientUserId,
    clientEmail: input.clientEmail,
    overallProgress: 80,
    status: "in-review",
    deliveryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    liveWebsiteUrl: "https://example.com",
    deploymentDetails: "Client-visible deployment details.",
    clientInstructions: "Client-visible launch instructions.",
    internalNotes: `INTERNAL-DELIVERY-SECRET-${input.tag}`,
    readyForReview: true,
    milestones: [
      {
        _id: new mongoose.Types.ObjectId(),
        title: "Visible launch milestone",
        description: "Client-visible milestone.",
        status: "in_review",
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        progress: 80,
        clientVisible: true,
        notes: "Client-visible milestone note.",
        order: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        title: "Hidden internal milestone",
        description: "Internal-only milestone.",
        status: "blocked",
        progress: 10,
        clientVisible: false,
        notes: `INTERNAL-MILESTONE-SECRET-${input.tag}`,
        order: 2,
        createdAt: now,
        updatedAt: now,
      },
    ],
    files: [
      {
        _id: new mongoose.Types.ObjectId(),
        name: "Launch handover.pdf",
        type: "application/pdf",
        sizeKB: 512,
        category: "docs",
        storageUrl: "https://assets.example/handover.pdf",
        addedAt: now,
      },
      {
        _id: new mongoose.Types.ObjectId(),
        name: "Private credentials.txt",
        type: "text/plain",
        sizeKB: 2,
        category: "credentials",
        storageUrl: "https://assets.example/private-credentials.txt",
        addedAt: now,
      },
    ],
    revisionRequests: [],
    approvalActions: [],
    e2eTestId: input.tag,
    createdAt: now,
    updatedAt: now,
  };
}

function invoiceDocument(input: {
  _id: mongoose.Types.ObjectId;
  invoiceNumber: string;
  clientId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  status: "draft" | "sent" | "paid";
  total: number;
  amountPaid: number;
  amountDue: number;
  tag: string;
  createdBy: mongoose.Types.ObjectId;
  issueDate: Date;
  dueDate: Date;
  paidAt?: Date;
}) {
  return {
    _id: input._id,
    invoiceNumber: input.invoiceNumber,
    clientId: input.clientId,
    projectId: input.projectId,
    lineItems: [
      {
        _id: new mongoose.Types.ObjectId(),
        description: "Client portal implementation",
        quantity: 1,
        unitPrice: input.total,
        taxRate: 0,
        amount: input.total,
      },
    ],
    subtotal: input.total,
    taxTotal: 0,
    discountTotal: 0,
    total: input.total,
    amountPaid: input.amountPaid,
    amountDue: input.amountDue,
    currency: "INR",
    status: input.status,
    issueDate: input.issueDate,
    dueDate: input.dueDate,
    sentAt: input.status === "draft" ? undefined : input.issueDate,
    paidAt: input.paidAt,
    billingDetails: {
      billingName: "Client Portal Billing",
      billingEmail: "billing@growavro.test",
      company: "Client Portal Co",
      address: "E2E Street",
      country: "India",
    },
    notes: "Client-visible invoice note.",
    terms: "Client-visible payment terms.",
    internalNotes: `INTERNAL-INVOICE-SECRET-${input.tag}`,
    createdBy: input.createdBy,
    updatedBy: input.createdBy,
    e2eTestId: input.tag,
    createdAt: input.issueDate,
    updatedAt: input.issueDate,
  };
}

async function withDb<T>(callback: (db: mongoose.mongo.Db) => Promise<T>): Promise<T> {
  assertSafeE2EEnv();
  await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.MONGODB_DB_NAME });
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB database handle is unavailable.");
    return await callback(db);
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

function assertSafeE2EEnv(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Client portal E2E DB helpers refuse NODE_ENV=production.");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  const dbName = process.env.MONGODB_DB_NAME ?? "";
  if (!/(^|[_-])(e2e|test)([_-]|$)/i.test(dbName)) {
    throw new Error("Client portal E2E DB helpers require an e2e/test database name.");
  }
}

function defaultNotificationPreferences() {
  return {
    projectUpdates: true,
    invoices: true,
    payments: true,
    maintenance: true,
    support: true,
    security: true,
    email: true,
  };
}

function hmacSha256(message: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(message).digest("hex");
}

function uniqueTag(label: string): string {
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const random = Math.random().toString(36).slice(2, 8);
  return `${safeLabel || "client"}-${Date.now().toString(36)}-${random}`;
}
