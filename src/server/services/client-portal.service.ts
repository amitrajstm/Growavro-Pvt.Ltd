import crypto from "node:crypto";
import mongoose, { type QueryFilter } from "mongoose";

import type {
  ClientProfileRecord,
  ClientListResult,
  ClientPortalSummary,
  ClientSecurityRecord,
} from "@/features/client/types";
import { getServerEnv, isRazorpayEnvAvailable } from "@/server/config/env";
import type { PermissionModule } from "@/lib/employee-permissions";
import { ApiError } from "@/server/http/errors";
import { AccountModel } from "@/server/models/Account";
import { AdminNotificationModel } from "@/server/models/AdminNotification";
import {
  CLIENT_NOTIFICATION_TYPES,
  type ClientNotificationDocument,
  ClientNotificationModel,
} from "@/server/models/ClientNotification";
import { ClientModel } from "@/server/models/Client";
import { DeliveryModel, type DeliveryDocument } from "@/server/models/Delivery";
import { InvoiceModel, type InvoiceDocument } from "@/server/models/Invoice";
import { MaintenancePlanModel } from "@/server/models/MaintenancePlan";
import { PaymentModel, type PaymentDocument } from "@/server/models/Payment";
import { PaymentWebhookEventModel } from "@/server/models/PaymentWebhookEvent";
import { ProjectModel, type ProjectDocument } from "@/server/models/Project";
import { SessionModel } from "@/server/models/Session";
import { SupportTicketModel } from "@/server/models/SupportTicket";
import { UserModel } from "@/server/models/User";
import {
  clientDeliveryRecord,
  clientInvoiceRecord,
  clientMaintenancePlanRecord,
  clientNotificationRecord,
  clientPaymentRecord,
  clientProfileRecord,
  clientProjectRecord,
  clientSupportTicketRecord,
} from "@/server/serializers/client-portal";
import { writeAuditLog } from "@/server/services/audit.service";
import { hashPassword, verifyPassword } from "@/server/services/password.service";
import type { ClientSessionContext } from "@/server/services/session.service";
import { safeEqual, sha256 } from "@/server/utils/crypto";

const { Types } = mongoose;

type PageOptions = {
  page?: number;
  pageSize?: number;
  status?: string;
};

type ClientContext = ClientSessionContext;
type ClientNotificationType = (typeof CLIENT_NOTIFICATION_TYPES)[number];
type RazorpayPaymentEntity = {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
};

function hasLinkedClient(
  ctx: ClientContext,
): ctx is ClientContext & { client: NonNullable<ClientContext["client"]> } {
  return Boolean(ctx.client);
}

function requireLinkedClient(
  ctx: ClientContext,
): asserts ctx is ClientContext & { client: NonNullable<ClientContext["client"]> } {
  if (!ctx.client) {
    throw new ApiError(403, "FORBIDDEN", "No client profile has been linked to this account yet.");
  }
}

function emptyList<T>(page = 1, pageSize = 25): ClientListResult<T> {
  return { rows: [], page, pageSize, total: 0 };
}

function paging(options: PageOptions = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function oid(value: string | mongoose.Types.ObjectId) {
  return new Types.ObjectId(String(value));
}

async function saveDocument(doc: unknown) {
  await (doc as { save: () => Promise<unknown> }).save();
}

function id(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "object" && "_id" in value && value._id) return String(value._id);
  return String(value);
}

function dateOnly(value: Date | undefined | null) {
  return value?.toISOString().slice(0, 10);
}

function hasId(values: unknown[] | undefined, target: unknown): boolean {
  const needle = String(target);
  return (values ?? []).some((value) => String(value) === needle);
}

function authorizedDeliveryFilter(ctx: ClientContext) {
  return {
    clientId: ctx.user._id,
  };
}

async function createAdminNotification(input: {
  type: string;
  title: string;
  body?: string;
  href: string;
  userId?: string;
  module?: PermissionModule;
  entityType?: string;
  entityId?: string;
  sensitive?: boolean;
}) {
  await AdminNotificationModel.create({
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href,
    createdBy: input.userId,
    recipientRole: "admin",
    module: input.module,
    entityType: input.entityType,
    entityId: input.entityId ? oid(input.entityId) : undefined,
    sensitive: input.sensitive,
  }).catch(() => undefined);
}

export async function createClientNotification(
  ctx: Pick<ClientContext, "client" | "user">,
  input: {
    type: ClientNotificationType;
    title: string;
    body?: string;
    href: string;
    entityType?: string;
    entityId?: string;
    module?: "projects" | "deliveries" | "invoices" | "payments" | "maintenance" | "support";
    emailStatus?: "not-required" | "queued" | "sent" | "failed" | "skipped";
  },
) {
  if (!ctx.client) return null;
  return ClientNotificationModel.create({
    clientId: ctx.client._id,
    userId: ctx.user._id,
    recipientUserId: ctx.user._id,
    recipientRole: "client",
    module: input.module,
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href,
    entityType: input.entityType,
    entityId: input.entityId ? oid(input.entityId) : undefined,
    emailStatus: input.emailStatus ?? "not-required",
  });
}

function activeClientNotificationFilter() {
  return {
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  };
}

function clientNotificationVisibilityFilter(
  ctx: ClientContext & { client: NonNullable<ClientContext["client"]> },
): Record<string, unknown> {
  return {
    $and: [
      activeClientNotificationFilter(),
      { clientId: ctx.client._id },
      {
        $or: [
          { recipientRole: "client" },
          { recipientRole: "user" },
          { recipientRole: { $exists: false } },
        ],
      },
      {
        $or: [
          { recipientUserId: ctx.user._id },
          { userId: ctx.user._id },
          {
            recipientUserId: { $exists: false },
            userId: { $exists: false },
          },
        ],
      },
    ],
  };
}

async function resolveClientProjectIds(ctx: ClientContext): Promise<string[]> {
  if (!hasLinkedClient(ctx)) return [];
  const explicit = new Set((ctx.client.projects ?? []).map((projectId) => projectId.toString()));
  const [deliveries, invoices, plans] = await Promise.all([
    DeliveryModel.find(authorizedDeliveryFilter(ctx)).select("projectId"),
    InvoiceModel.find({ clientId: ctx.client._id, projectId: { $exists: true } }).select(
      "projectId",
    ),
    MaintenancePlanModel.find({ clientId: ctx.client._id, projectId: { $exists: true } }).select(
      "projectId",
    ),
  ]);
  deliveries.forEach((delivery) => explicit.add(delivery.projectId.toString()));
  invoices.forEach((invoice) => {
    if (invoice.projectId) explicit.add(invoice.projectId.toString());
  });
  plans.forEach((plan) => {
    if (plan.projectId) explicit.add(plan.projectId.toString());
  });
  return [...explicit];
}

export async function requireClientResourceAccess(ctx: ClientContext) {
  requireLinkedClient(ctx);
  return ctx.client;
}

export async function requireProjectClientAccess(
  ctx: ClientContext,
  projectId: string,
): Promise<ProjectDocument> {
  const projectIds = await resolveClientProjectIds(ctx);
  if (!projectIds.includes(projectId)) {
    throw new ApiError(404, "NOT_FOUND", "Project not found.");
  }
  const project = await ProjectModel.findById(projectId);
  if (!project) throw new ApiError(404, "NOT_FOUND", "Project not found.");
  return project;
}

export async function requireInvoiceClientAccess(
  ctx: ClientContext,
  invoiceId: string,
): Promise<InvoiceDocument> {
  requireLinkedClient(ctx);
  const invoice = await InvoiceModel.findOne({
    _id: invoiceId,
    clientId: ctx.client._id,
    status: { $ne: "draft" },
  });
  if (!invoice) throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
  return invoice;
}

async function requireDeliveryClientAccess(
  ctx: ClientContext,
  deliveryId: string,
): Promise<DeliveryDocument> {
  const projectIds = await resolveClientProjectIds(ctx);
  const delivery = await DeliveryModel.findOne({
    _id: deliveryId,
    $or: [
      { projectId: { $in: projectIds.map((projectId) => oid(projectId)) } },
      authorizedDeliveryFilter(ctx),
    ],
  });
  if (!delivery) throw new ApiError(404, "NOT_FOUND", "Delivery not found.");
  return delivery;
}

async function projectsByIds(projectIds: string[]): Promise<ProjectDocument[]> {
  if (!projectIds.length) return [];
  return ProjectModel.find({ _id: { $in: projectIds.map((projectId) => oid(projectId)) } });
}

export async function getClientDashboard(ctx: ClientContext): Promise<ClientPortalSummary> {
  if (!hasLinkedClient(ctx)) {
    return {
      client: clientProfileRecord(ctx.user, null),
      metrics: {
        activeProjects: 0,
        averageProjectProgress: 0,
        upcomingMilestones: 0,
        deliveriesAwaitingReview: 0,
        pendingInvoices: 0,
        paidInvoices: 0,
        activeMaintenancePlans: 0,
        upcomingRenewals: 0,
        openSupportTickets: 0,
        unreadNotifications: 0,
      },
      recentProjectUpdates: [],
      upcomingDeadlines: [],
      recentInvoices: [],
      deliveryProgress: [],
      quickActions: [{ label: "Contact Support", href: "/client/support", kind: "support" }],
    };
  }
  const projectIds = await resolveClientProjectIds(ctx);
  const [
    projects,
    deliveries,
    invoices,
    maintenancePlans,
    openSupportTickets,
    unreadNotifications,
  ] = await Promise.all([
    projectsByIds(projectIds),
    DeliveryModel.find({ projectId: { $in: projectIds.map((projectId) => oid(projectId)) } }).sort({
      updatedAt: -1,
    }),
    InvoiceModel.find({ clientId: ctx.client._id, status: { $ne: "draft" } }).sort({
      issueDate: -1,
    }),
    MaintenancePlanModel.find({ clientId: ctx.client._id, status: { $ne: "draft" } }).sort({
      renewalDate: 1,
    }),
    SupportTicketModel.countDocuments({
      clientId: ctx.client._id,
      status: { $in: ["open", "in-progress", "waiting-for-client"] },
    }),
    ClientNotificationModel.countDocuments({
      $and: [clientNotificationVisibilityFilter(ctx), { readAt: undefined }],
    } as QueryFilter<ClientNotificationDocument>),
  ]);

  const activeProjects = projects.filter(
    (project) => !["delivered", "cancelled"].includes(project.status),
  );
  const averageProjectProgress = activeProjects.length
    ? Math.round(
        activeProjects.reduce((sum, project) => sum + (project.progress ?? 0), 0) /
          activeProjects.length,
      )
    : 0;
  const upcomingMilestones = deliveries.flatMap((delivery) =>
    (delivery.milestones ?? [])
      .filter((milestone) => milestone.clientVisible && milestone.status !== "completed")
      .filter((milestone) => !milestone.dueDate || milestone.dueDate >= new Date())
      .map((milestone) => ({
        id: milestone._id?.toString() ?? "",
        title: milestone.title,
        dueDate: dateOnly(milestone.dueDate),
        projectId: delivery.projectId.toString(),
        projectTitle:
          projects.find((project) => project._id.toString() === delivery.projectId.toString())
            ?.title ?? "Project",
      })),
  );
  const deliveriesAwaitingReview = deliveries.filter(
    (delivery) => delivery.readyForReview && !delivery.finalApprovedAt,
  );
  const pendingInvoices = invoices.filter((invoice) =>
    ["sent", "viewed", "partially-paid", "overdue"].includes(invoice.status),
  );
  const paidInvoices = invoices.filter((invoice) => invoice.status === "paid");
  const activePlans = maintenancePlans.filter((plan) => plan.status === "active");
  const in30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const upcomingRenewals = maintenancePlans.filter(
    (plan) => plan.status === "active" && plan.renewalDate && plan.renewalDate <= in30,
  );

  const deliveryMap = new Map(
    deliveries.map((delivery) => [delivery.projectId.toString(), delivery]),
  );
  const recentProjectUpdates = projects
    .slice()
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 5)
    .map((project) => clientProjectRecord(project, deliveryMap.get(project._id.toString())));

  const quickActions: ClientPortalSummary["quickActions"] = [];
  if (projects[0])
    quickActions.push({
      label: "View Project",
      href: `/client/projects/${projects[0]._id}`,
      kind: "project",
    });
  if (deliveriesAwaitingReview[0]) {
    quickActions.push({
      label: "Review Delivery",
      href: `/client/deliveries/${deliveriesAwaitingReview[0]._id}`,
      kind: "delivery",
    });
  }
  if (pendingInvoices[0]) {
    quickActions.push({
      label: "Download Invoice",
      href: `/client/invoices/${pendingInvoices[0]._id}`,
      kind: "invoice",
    });
    quickActions.push({
      label: "Make Payment",
      href: `/client/invoices/${pendingInvoices[0]._id}`,
      kind: "payment",
    });
  }
  quickActions.push({ label: "Open Support Ticket", href: "/client/support/new", kind: "support" });

  return {
    client: clientProfileRecord(ctx.user, ctx.client),
    metrics: {
      activeProjects: activeProjects.length,
      averageProjectProgress,
      upcomingMilestones: upcomingMilestones.length,
      deliveriesAwaitingReview: deliveriesAwaitingReview.length,
      pendingInvoices: pendingInvoices.length,
      paidInvoices: paidInvoices.length,
      activeMaintenancePlans: activePlans.length,
      upcomingRenewals: upcomingRenewals.length,
      openSupportTickets,
      unreadNotifications,
    },
    recentProjectUpdates,
    upcomingDeadlines: upcomingMilestones.slice(0, 6),
    recentInvoices: invoices.slice(0, 5).map((invoice) => clientInvoiceRecord(invoice, projects)),
    deliveryProgress: deliveries
      .slice(0, 5)
      .map((delivery) => clientDeliveryRecord(delivery, projects)),
    quickActions,
  };
}

export async function listClientProjects(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const projectIds = await resolveClientProjectIds(ctx);
  const filter = { _id: { $in: projectIds.map((projectId) => oid(projectId)) } };
  const [rows, total, deliveries] = await Promise.all([
    ProjectModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    ProjectModel.countDocuments(filter),
    DeliveryModel.find({ projectId: { $in: projectIds.map((projectId) => oid(projectId)) } }),
  ]);
  const deliveryMap = new Map(
    deliveries.map((delivery) => [delivery.projectId.toString(), delivery]),
  );
  return {
    rows: rows.map((project) =>
      clientProjectRecord(project, deliveryMap.get(project._id.toString())),
    ),
    page,
    pageSize,
    total,
  };
}

export async function getClientProject(ctx: ClientContext, projectId: string) {
  requireLinkedClient(ctx);
  const project = await requireProjectClientAccess(ctx, projectId);
  const [delivery, invoices, plans] = await Promise.all([
    DeliveryModel.findOne({ projectId: project._id }),
    InvoiceModel.find({
      clientId: ctx.client._id,
      projectId: project._id,
      status: { $ne: "draft" },
    }).sort({ issueDate: -1 }),
    MaintenancePlanModel.find({
      clientId: ctx.client._id,
      projectId: project._id,
      status: { $ne: "draft" },
    }).sort({ renewalDate: 1 }),
  ]);
  return {
    project: clientProjectRecord(project, delivery),
    delivery: delivery ? clientDeliveryRecord(delivery, [project]) : null,
    invoices: invoices.map((invoice) => clientInvoiceRecord(invoice, [project])),
    maintenancePlans: plans.map((plan) => clientMaintenancePlanRecord(plan, [project])),
  };
}

export async function listClientDeliveries(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const projectIds = await resolveClientProjectIds(ctx);
  const filter = { projectId: { $in: projectIds.map((projectId) => oid(projectId)) } };
  const [rows, total, projects] = await Promise.all([
    DeliveryModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    DeliveryModel.countDocuments(filter),
    projectsByIds(projectIds),
  ]);
  return {
    rows: rows.map((delivery) => clientDeliveryRecord(delivery, projects)),
    page,
    pageSize,
    total,
  };
}

export async function getClientDelivery(ctx: ClientContext, deliveryId: string) {
  const delivery = await requireDeliveryClientAccess(ctx, deliveryId);
  const projects = await projectsByIds([delivery.projectId.toString()]);
  return clientDeliveryRecord(delivery, projects);
}

export async function requestDeliveryRevision(
  ctx: ClientContext,
  deliveryId: string,
  input: {
    category: string;
    description: string;
    priority: "low" | "normal" | "high" | "urgent";
    attachments: unknown[];
  },
  request: Request,
) {
  requireLinkedClient(ctx);
  const delivery = await requireDeliveryClientAccess(ctx, deliveryId);
  delivery.revisionRequests.push({
    note: input.description,
    category: input.category,
    description: input.description,
    priority: input.priority,
    status: "submitted",
    attachments: input.attachments as never[],
    createdBy: ctx.user._id,
    createdAt: new Date(),
    resolved: false,
  });
  delivery.readyForReview = false;
  await saveDocument(delivery);
  await createAdminNotification({
    type: "client.delivery_revision_requested",
    title: "Revision requested",
    body: input.category,
    href: `/admin/deliveries/${delivery.projectId}`,
    userId: ctx.user._id.toString(),
  });
  await createClientNotification(ctx, {
    type: "revision-status-update",
    title: "Revision request submitted",
    body: input.category,
    href: `/client/deliveries/${delivery._id}`,
    entityType: "Delivery",
    entityId: delivery._id.toString(),
  });
  await writeAuditLog(request, {
    userId: ctx.user._id.toString(),
    action: "client.delivery_revision_requested",
    entityType: "Delivery",
    entityId: delivery._id.toString(),
  });
  const projects = await projectsByIds([delivery.projectId.toString()]);
  return clientDeliveryRecord(delivery, projects);
}

export async function approveDelivery(
  ctx: ClientContext,
  deliveryId: string,
  input: {
    type: "milestone-approved" | "final-approved" | "completion-confirmed";
    milestoneId?: string;
    confirmFinal?: boolean;
    comment?: string;
  },
  request: Request,
) {
  requireLinkedClient(ctx);
  const delivery = await requireDeliveryClientAccess(ctx, deliveryId);
  if (input.type === "final-approved" && !input.confirmFinal) {
    throw new ApiError(400, "BAD_REQUEST", "Final approval requires confirmation.");
  }
  if (input.type === "milestone-approved" && !input.milestoneId) {
    throw new ApiError(400, "BAD_REQUEST", "Select a milestone to approve.");
  }
  if (
    delivery.approvalActions.some(
      (action) =>
        action.type === input.type &&
        (!input.milestoneId || String(action.milestoneId) === input.milestoneId),
    )
  ) {
    throw new ApiError(409, "CONFLICT", "This approval was already recorded.");
  }

  delivery.approvalActions.push({
    type: input.type,
    milestoneId: input.milestoneId ? oid(input.milestoneId) : undefined,
    comment: input.comment,
    createdBy: ctx.user._id,
    createdAt: new Date(),
  });
  if (input.type === "final-approved") {
    delivery.finalApprovedAt = new Date();
    delivery.readyForReview = false;
  }
  if (input.type === "completion-confirmed") {
    delivery.completionConfirmedAt = new Date();
  }
  await saveDocument(delivery);

  await createAdminNotification({
    type: "client.delivery_approved",
    title: input.type === "final-approved" ? "Final delivery approved" : "Delivery approval update",
    body: ctx.client.company || ctx.client.name,
    href: `/admin/deliveries/${delivery.projectId}`,
    userId: ctx.user._id.toString(),
  });
  await writeAuditLog(request, {
    userId: ctx.user._id.toString(),
    action: `client.${input.type}`,
    entityType: "Delivery",
    entityId: delivery._id.toString(),
  });
  const projects = await projectsByIds([delivery.projectId.toString()]);
  return clientDeliveryRecord(delivery, projects);
}

export async function listClientInvoices(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const filter: Record<string, unknown> = {
    clientId: ctx.client._id,
    status: { $ne: "draft" },
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total, projects] = await Promise.all([
    InvoiceModel.find(filter).sort({ issueDate: -1 }).skip(skip).limit(pageSize),
    InvoiceModel.countDocuments(filter),
    projectsByIds(await resolveClientProjectIds(ctx)),
  ]);
  return {
    rows: rows.map((invoice) => clientInvoiceRecord(invoice, projects)),
    page,
    pageSize,
    total,
  };
}

export async function getClientInvoice(ctx: ClientContext, invoiceId: string, request?: Request) {
  requireLinkedClient(ctx);
  const invoice = await requireInvoiceClientAccess(ctx, invoiceId);
  if (invoice.status === "sent") {
    invoice.status = "viewed";
    invoice.viewedAt = invoice.viewedAt ?? new Date();
    await saveDocument(invoice);
    if (request) {
      await writeAuditLog(request, {
        userId: ctx.user._id.toString(),
        action: "client.invoice_viewed",
        entityType: "Invoice",
        entityId: invoice._id.toString(),
      });
    }
  }
  const projects = await projectsByIds(await resolveClientProjectIds(ctx));
  const payments = await PaymentModel.find({
    invoiceId: invoice._id,
    clientId: ctx.client._id,
  }).sort({
    createdAt: -1,
  });
  return {
    invoice: clientInvoiceRecord(invoice, projects),
    payments: payments.map((payment) => clientPaymentRecord(payment, [invoice])),
  };
}

export function printableClientInvoiceHtml(
  invoice: Awaited<ReturnType<typeof getClientInvoice>>["invoice"],
) {
  const rows = invoice.lineItems
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.description)}</td><td>${item.quantity}</td><td>${item.unitPrice.toFixed(
          2,
        )}</td><td>${item.taxRate}%</td><td>${item.amount.toFixed(2)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
    invoice.invoiceNumber,
  )}</title><style>body{font-family:Inter,Arial,sans-serif;margin:40px;color:#07111F}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #E2E8F0;padding:10px;text-align:left}.totals{margin-left:auto;width:280px}.brand{display:flex;align-items:center;gap:16px}</style></head><body><div class="brand"><img src="/Growavro-Logo.png" alt="Growavro" width="140"><h1>Invoice</h1></div><p><strong>${escapeHtml(
    invoice.invoiceNumber,
  )}</strong></p><p>Issue: ${new Date(invoice.issueDate).toLocaleDateString()}<br>Due: ${new Date(
    invoice.dueDate,
  ).toLocaleDateString()}<br>Status: ${escapeHtml(invoice.status)}</p><h2>Bill To</h2><p>${escapeHtml(
    invoice.billingDetails.billingName,
  )}<br>${escapeHtml(invoice.billingDetails.billingEmail ?? "")}<br>${escapeHtml(
    invoice.billingDetails.address ?? "",
  )}</p><table><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Tax</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table><table class="totals"><tbody><tr><td>Subtotal</td><td>${invoice.subtotal.toFixed(
    2,
  )}</td></tr><tr><td>Tax</td><td>${invoice.taxTotal.toFixed(2)}</td></tr><tr><td>Discount</td><td>${invoice.discountTotal.toFixed(
    2,
  )}</td></tr><tr><td><strong>Total</strong></td><td><strong>${invoice.currency} ${invoice.total.toFixed(
    2,
  )}</strong></td></tr><tr><td>Paid</td><td>${invoice.amountPaid.toFixed(
    2,
  )}</td></tr><tr><td>Due</td><td>${invoice.amountDue.toFixed(
    2,
  )}</td></tr></tbody></table><p>${escapeHtml(invoice.notes ?? "")}</p><p>${escapeHtml(
    invoice.terms ?? "",
  )}</p></body></html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function listClientPayments(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const filter: Record<string, unknown> = {
    clientId: ctx.client._id,
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total, invoices] = await Promise.all([
    PaymentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    PaymentModel.countDocuments(filter),
    InvoiceModel.find({ clientId: ctx.client._id }),
  ]);
  return {
    rows: rows.map((payment) => clientPaymentRecord(payment, invoices)),
    page,
    pageSize,
    total,
  };
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function invoiceStatusFromPaymentAmounts(invoice: InvoiceDocument) {
  if (invoice.status === "cancelled" || invoice.status === "draft") return invoice.status;
  if (invoice.amountDue <= 0) return "paid";
  if (invoice.amountPaid > 0) return "partially-paid";
  if (invoice.dueDate < new Date()) return "overdue";
  return invoice.status;
}

function expectedProviderAmount(amount: number): number {
  return Math.round(amount * 100);
}

function assertRazorpayPaymentMatchesRecord(
  payment: PaymentDocument | null,
  entity: RazorpayPaymentEntity | undefined,
) {
  if (!payment || !entity) return;
  if (entity.amount !== undefined && entity.amount !== expectedProviderAmount(payment.amount)) {
    throw new ApiError(400, "BAD_REQUEST", "Webhook payment amount does not match the order.");
  }
  if (entity.currency && entity.currency.toUpperCase() !== payment.currency.toUpperCase()) {
    throw new ApiError(400, "BAD_REQUEST", "Webhook payment currency does not match the order.");
  }
}

async function syncClientInvoicePayments(
  invoiceId: string,
  clientId: string | mongoose.Types.ObjectId,
) {
  const invoice = await InvoiceModel.findOne({ _id: invoiceId, clientId });
  if (!invoice) return null;
  const payments = await PaymentModel.find({
    invoiceId,
    clientId,
    status: { $in: ["paid", "partially-refunded", "refunded"] },
  });
  const amountPaid = roundMoney(
    payments.reduce(
      (sum, payment) => sum + Math.max(0, payment.amount - (payment.refundedAmount ?? 0)),
      0,
    ),
  );
  invoice.amountPaid = Math.min(invoice.total, amountPaid);
  invoice.amountDue = roundMoney(Math.max(0, invoice.total - invoice.amountPaid));
  invoice.status = invoiceStatusFromPaymentAmounts(invoice) as InvoiceDocument["status"];
  if (invoice.status === "paid" && !invoice.paidAt) invoice.paidAt = new Date();
  await saveDocument(invoice);
  return invoice;
}

async function queueClientPaymentNotification(input: {
  payment: PaymentDocument;
  invoice: InvoiceDocument | null;
  type: "payment-received" | "payment-failed";
}) {
  const href = input.invoice?._id ? `/client/invoices/${input.invoice._id}` : "/client/payments";
  await ClientNotificationModel.updateOne(
    {
      clientId: input.payment.clientId,
      type: input.type,
      entityId: input.payment._id,
    },
    {
      $setOnInsert: {
        clientId: input.payment.clientId,
        userId: input.payment.recordedBy,
        recipientUserId: input.payment.recordedBy,
        recipientRole: "client",
        module: "payments",
        type: input.type,
        title: input.type === "payment-received" ? "Payment received" : "Payment failed",
        body: input.invoice?.invoiceNumber ?? `${input.payment.currency} ${input.payment.amount}`,
        href,
        entityType: "Payment",
        entityId: input.payment._id,
        emailStatus: "queued",
      },
    },
    { upsert: true },
  );
}

export async function createRazorpayOrder(ctx: ClientContext, invoiceId: string) {
  requireLinkedClient(ctx);
  const env = getServerEnv();
  if (!isRazorpayEnvAvailable(env)) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Online payment is not configured yet.");
  }
  const invoice = await requireInvoiceClientAccess(ctx, invoiceId);
  if (invoice.status === "paid" || invoice.status === "cancelled" || invoice.amountDue <= 0) {
    throw new ApiError(409, "CONFLICT", "This invoice is not payable.");
  }
  const amountPaise = Math.round(invoice.amountDue * 100);
  const reusableOrder = await PaymentModel.findOne({
    clientId: ctx.client._id,
    invoiceId: invoice._id,
    provider: "razorpay",
    providerOrderId: { $exists: true },
    status: { $in: ["pending", "processing"] },
    createdAt: { $gte: new Date(Date.now() - 30 * 60 * 1000) },
  }).sort({ createdAt: -1 });

  if (reusableOrder?.providerOrderId) {
    return {
      orderId: reusableOrder.providerOrderId,
      amount: expectedProviderAmount(reusableOrder.amount),
      currency: reusableOrder.currency,
      keyId: env.razorpayKeyId,
      invoiceId: invoice._id.toString(),
      paymentId: reusableOrder._id.toString(),
    };
  }

  const receipt = `${invoice.invoiceNumber}`.slice(0, 40);
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString(
        "base64",
      )}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: invoice.currency,
      receipt,
      notes: { invoiceId: invoice._id.toString(), clientId: ctx.client._id.toString() },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Unable to create payment order.");
  }
  const order = (await response.json()) as { id: string; amount: number; currency: string };
  if (!order.id || order.amount !== amountPaise || order.currency !== invoice.currency) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Payment provider returned an invalid order.");
  }
  const payment = await PaymentModel.findOneAndUpdate(
    { provider: "razorpay", providerOrderId: order.id },
    {
      $setOnInsert: {
        clientId: ctx.client._id,
        projectId: invoice.projectId,
        invoiceId: invoice._id,
        amount: invoice.amountDue,
        currency: invoice.currency,
        method: "razorpay",
        provider: "razorpay",
        providerOrderId: order.id,
        status: "pending",
        recordedBy: ctx.user._id,
        idempotencyKey: sha256(`${invoice._id}:${order.id}`),
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  return {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: env.razorpayKeyId,
    invoiceId: invoice._id.toString(),
    paymentId: payment._id.toString(),
  };
}

function razorpaySignature(message: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(message).digest("hex");
}

export async function verifyRazorpayPayment(
  ctx: ClientContext,
  input: {
    invoiceId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  },
  request: Request,
) {
  requireLinkedClient(ctx);
  const env = getServerEnv();
  if (!isRazorpayEnvAvailable(env)) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Online payment is not configured yet.");
  }
  await requireInvoiceClientAccess(ctx, input.invoiceId);
  const expected = razorpaySignature(
    `${input.razorpayOrderId}|${input.razorpayPaymentId}`,
    env.razorpayKeySecret,
  );
  if (!safeEqual(expected, input.razorpaySignature)) {
    throw new ApiError(403, "FORBIDDEN", "Payment signature verification failed.");
  }
  const payment = await PaymentModel.findOneAndUpdate(
    {
      provider: "razorpay",
      providerOrderId: input.razorpayOrderId,
      invoiceId: input.invoiceId,
      clientId: ctx.client._id,
    },
    {
      providerTransactionId: input.razorpayPaymentId,
      providerSignature: input.razorpaySignature,
      status: "processing",
      updatedBy: ctx.user._id,
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!payment) throw new ApiError(404, "NOT_FOUND", "Payment order not found.");
  await writeAuditLog(request, {
    userId: ctx.user._id.toString(),
    action: "client.payment_signature_verified",
    entityType: "Payment",
    entityId: payment._id.toString(),
  });
  return clientPaymentRecord(payment);
}

export async function handleRazorpayWebhook(request: Request) {
  const env = getServerEnv();
  if (!isRazorpayEnvAvailable(env)) {
    throw new ApiError(503, "SERVICE_UNAVAILABLE", "Razorpay webhook is not configured.");
  }
  const rawBody = await request.text();
  if (rawBody.length > 128 * 1024) {
    throw new ApiError(413, "BAD_REQUEST", "Webhook payload is too large.");
  }
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const expected = razorpaySignature(rawBody, env.razorpayWebhookSecret);
  if (!signature || !safeEqual(expected, signature)) {
    throw new ApiError(403, "FORBIDDEN", "Invalid webhook signature.");
  }

  let payload: {
    event?: string;
    created_at?: number;
    payload?: {
      payment?: { entity?: RazorpayPaymentEntity };
      order?: { entity?: { id?: string } };
    };
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Webhook payload is not valid JSON.");
  }
  const eventType = payload.event ?? "unknown";
  const paymentEntity = payload.payload?.payment?.entity;
  const orderId = paymentEntity?.order_id ?? payload.payload?.order?.entity?.id;
  const paymentId = paymentEntity?.id;
  const eventId = `${eventType}:${paymentId ?? orderId ?? payload.created_at ?? sha256(rawBody)}`;

  let webhookEvent;
  try {
    webhookEvent = await PaymentWebhookEventModel.create({
      provider: "razorpay",
      eventId,
      eventType,
      signatureHash: sha256(signature),
      payloadSummary: { orderId, paymentId },
      status: "received",
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return { ok: true, duplicate: true };
    }
    throw error;
  }

  try {
    if (!orderId) throw new ApiError(400, "BAD_REQUEST", "Webhook does not include an order id.");
    const payment = await PaymentModel.findOne({ provider: "razorpay", providerOrderId: orderId });
    if (!payment) throw new ApiError(404, "NOT_FOUND", "Payment order not found.");
    assertRazorpayPaymentMatchesRecord(payment, paymentEntity);
    const invoice = payment.invoiceId
      ? await InvoiceModel.findOne({ _id: payment.invoiceId, clientId: payment.clientId })
      : null;

    if (["payment.captured", "order.paid", "payment.authorized"].includes(eventType)) {
      if (payment.status !== "paid") {
        payment.status = eventType === "payment.authorized" ? "processing" : "paid";
        payment.providerTransactionId = paymentId ?? payment.providerTransactionId;
        if (eventType !== "payment.authorized") payment.paidAt = new Date();
        await saveDocument(payment);
      }
      if (invoice && payment.clientId && eventType !== "payment.authorized") {
        const syncedInvoice = await syncClientInvoicePayments(
          invoice._id.toString(),
          payment.clientId,
        );
        await queueClientPaymentNotification({
          payment,
          invoice: syncedInvoice ?? invoice,
          type: "payment-received",
        });
        await createAdminNotification({
          type: "payment.razorpay_captured",
          title: "Razorpay payment captured",
          body: invoice.invoiceNumber,
          href: `/admin/payments/${payment._id}`,
          module: "payments",
          entityType: "Payment",
          entityId: payment._id.toString(),
        });
      }
    }

    if (eventType === "payment.failed" && payment.status !== "paid") {
      payment.status = "failed";
      payment.failedAt = new Date();
      await saveDocument(payment);
      await queueClientPaymentNotification({
        payment,
        invoice,
        type: "payment-failed",
      });
      await createAdminNotification({
        type: "payment.razorpay_failed",
        title: "Razorpay payment failed",
        body: invoice?.invoiceNumber ?? payment.providerOrderId ?? undefined,
        href: `/admin/payments/${payment._id}`,
        module: "payments",
        entityType: "Payment",
        entityId: payment._id.toString(),
      });
    }

    webhookEvent.status = "processed";
    webhookEvent.processedAt = new Date();
    await saveDocument(webhookEvent);
    return { ok: true };
  } catch (error) {
    webhookEvent.status = "failed";
    webhookEvent.errorMessage =
      error instanceof Error ? error.message : "Webhook processing failed.";
    await saveDocument(webhookEvent);
    throw error;
  }
}

export async function listClientMaintenancePlans(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const filter: Record<string, unknown> = {
    clientId: ctx.client._id,
    status: { $ne: "draft" },
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total, projects] = await Promise.all([
    MaintenancePlanModel.find(filter)
      .sort({ renewalDate: 1, updatedAt: -1 })
      .skip(skip)
      .limit(pageSize),
    MaintenancePlanModel.countDocuments(filter),
    projectsByIds(await resolveClientProjectIds(ctx)),
  ]);
  return {
    rows: rows.map((plan) => clientMaintenancePlanRecord(plan, projects)),
    page,
    pageSize,
    total,
  };
}

export async function getClientMaintenancePlan(ctx: ClientContext, planId: string) {
  requireLinkedClient(ctx);
  const plan = await MaintenancePlanModel.findOne({
    _id: planId,
    clientId: ctx.client._id,
    status: { $ne: "draft" },
  });
  if (!plan) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  const [projects, invoices, payments] = await Promise.all([
    projectsByIds(await resolveClientProjectIds(ctx)),
    InvoiceModel.find({
      clientId: ctx.client._id,
      _id: { $in: plan.invoiceIds ?? [] },
      status: { $ne: "draft" },
    }),
    PaymentModel.find({ clientId: ctx.client._id, _id: { $in: plan.paymentIds ?? [] } }),
  ]);
  return {
    plan: clientMaintenancePlanRecord(plan, projects),
    invoices: invoices.map((invoice) => clientInvoiceRecord(invoice, projects)),
    payments: payments.map((payment) => clientPaymentRecord(payment, invoices)),
  };
}

export async function requestMaintenanceChange(
  ctx: ClientContext,
  planId: string,
  input: { action: "renewal" | "upgrade" | "cancellation"; message?: string },
) {
  requireLinkedClient(ctx);
  const plan = await MaintenancePlanModel.findOne({
    _id: planId,
    clientId: ctx.client._id,
    status: { $ne: "draft" },
  });
  if (!plan) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  const ticket = await SupportTicketModel.create({
    clientId: ctx.client._id,
    userId: ctx.user._id,
    projectId: plan.projectId,
    maintenancePlanId: plan._id,
    subject: `Maintenance ${input.action} request: ${plan.name}`,
    category: `maintenance-${input.action}`,
    priority: input.action === "cancellation" ? "high" : "normal",
    status: "open",
    messages: [
      {
        authorType: "client",
        authorId: ctx.user._id,
        body: input.message || `Please review this ${input.action} request.`,
        visibility: "client",
      },
    ],
  });
  await createAdminNotification({
    type: "client.maintenance_request",
    title: "Maintenance request",
    body: `${input.action}: ${plan.name}`,
    href: `/admin/maintenance-plans/${plan._id}`,
    userId: ctx.user._id.toString(),
  });
  return clientSupportTicketRecord(ticket);
}

export async function listClientSupportTickets(ctx: ClientContext, options: PageOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return emptyList(page, pageSize);
  const filter: Record<string, unknown> = {
    clientId: ctx.client._id,
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total] = await Promise.all([
    SupportTicketModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    SupportTicketModel.countDocuments(filter),
  ]);
  return { rows: rows.map(clientSupportTicketRecord), page, pageSize, total };
}

export async function getClientSupportTicket(ctx: ClientContext, ticketId: string) {
  requireLinkedClient(ctx);
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, clientId: ctx.client._id });
  if (!ticket) throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
  return clientSupportTicketRecord(ticket);
}

export async function createClientSupportTicket(
  ctx: ClientContext,
  input: {
    projectId?: string;
    maintenancePlanId?: string;
    subject: string;
    category: string;
    priority: "low" | "normal" | "high" | "urgent";
    message: string;
    attachments: unknown[];
  },
) {
  requireLinkedClient(ctx);
  if (input.projectId) await requireProjectClientAccess(ctx, input.projectId);
  if (input.maintenancePlanId) {
    const plan = await MaintenancePlanModel.findOne({
      _id: input.maintenancePlanId,
      clientId: ctx.client._id,
    });
    if (!plan) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  }
  const ticket = await SupportTicketModel.create({
    clientId: ctx.client._id,
    userId: ctx.user._id,
    projectId: input.projectId ? oid(input.projectId) : undefined,
    maintenancePlanId: input.maintenancePlanId ? oid(input.maintenancePlanId) : undefined,
    subject: input.subject,
    category: input.category,
    priority: input.priority,
    status: "open",
    attachments: input.attachments as never[],
    messages: [
      {
        authorType: "client",
        authorId: ctx.user._id,
        body: input.message,
        visibility: "client",
        attachments: input.attachments as never[],
      },
    ],
  });
  await createAdminNotification({
    type: "client.support_ticket_created",
    title: "New support ticket",
    body: input.subject,
    href: "/admin/clients",
    userId: ctx.user._id.toString(),
  });
  return clientSupportTicketRecord(ticket);
}

export async function replyClientSupportTicket(
  ctx: ClientContext,
  ticketId: string,
  input: { message: string; attachments: unknown[] },
) {
  requireLinkedClient(ctx);
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, clientId: ctx.client._id });
  if (!ticket) throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
  if (ticket.status === "closed") {
    throw new ApiError(409, "CONFLICT", "Closed tickets must be reopened before replying.");
  }
  ticket.messages.push({
    authorType: "client",
    authorId: ctx.user._id,
    body: input.message,
    visibility: "client",
    attachments: input.attachments as never[],
  });
  if (ticket.status === "waiting-for-client") ticket.status = "in-progress";
  await saveDocument(ticket);
  await createAdminNotification({
    type: "client.support_ticket_reply",
    title: "Client replied to ticket",
    body: ticket.subject,
    href: "/admin/clients",
    userId: ctx.user._id.toString(),
  });
  return clientSupportTicketRecord(ticket);
}

export async function updateClientSupportTicketStatus(
  ctx: ClientContext,
  ticketId: string,
  status: "open" | "in-progress" | "waiting-for-client" | "resolved" | "closed",
) {
  requireLinkedClient(ctx);
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, clientId: ctx.client._id });
  if (!ticket) throw new ApiError(404, "NOT_FOUND", "Support ticket not found.");
  if (status === "open" && ticket.status === "closed") {
    ticket.status = "open";
    ticket.closedAt = undefined;
  } else if (status === "closed" && ticket.status !== "closed") {
    ticket.status = "closed";
    ticket.closedAt = new Date();
  } else if (status !== "open" && status !== "closed") {
    throw new ApiError(403, "FORBIDDEN", "Clients may only close or reopen tickets.");
  }
  await saveDocument(ticket);
  return clientSupportTicketRecord(ticket);
}

export async function listClientNotifications(
  ctx: ClientContext,
  options: PageOptions = {},
): Promise<ClientListResult<ReturnType<typeof clientNotificationRecord>>> {
  const { page, pageSize, skip } = paging(options);
  if (!hasLinkedClient(ctx)) return { ...emptyList(page, pageSize), unread: 0 };
  const filter: Record<string, unknown> = {
    $and: [
      clientNotificationVisibilityFilter(ctx),
      {
        ...(options.status === "unread" ? { readAt: undefined } : {}),
        ...(options.status === "read" ? { readAt: { $ne: undefined } } : {}),
      },
    ],
  };
  const unreadFilter = {
    $and: [clientNotificationVisibilityFilter(ctx), { readAt: undefined }],
  };
  const [rows, total, unread] = await Promise.all([
    ClientNotificationModel.find(filter as QueryFilter<ClientNotificationDocument>)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize),
    ClientNotificationModel.countDocuments(filter as QueryFilter<ClientNotificationDocument>),
    ClientNotificationModel.countDocuments(unreadFilter as QueryFilter<ClientNotificationDocument>),
  ]);
  return { rows: rows.map(clientNotificationRecord), page, pageSize, total, unread };
}

export async function markClientNotificationRead(ctx: ClientContext, notificationId: string) {
  requireLinkedClient(ctx);
  const notification = await ClientNotificationModel.findOneAndUpdate(
    {
      $and: [clientNotificationVisibilityFilter(ctx), { _id: notificationId }],
    } as QueryFilter<ClientNotificationDocument>,
    { readAt: new Date() },
    { returnDocument: "after" },
  );
  if (!notification) throw new ApiError(404, "NOT_FOUND", "Notification not found.");
  return clientNotificationRecord(notification);
}

export async function markAllClientNotificationsRead(ctx: ClientContext) {
  requireLinkedClient(ctx);
  await ClientNotificationModel.updateMany(
    {
      $and: [clientNotificationVisibilityFilter(ctx), { readAt: undefined }],
    } as QueryFilter<ClientNotificationDocument>,
    { $set: { readAt: new Date() } },
  );
  return { ok: true };
}

export async function getClientProfile(ctx: ClientContext) {
  return clientProfileRecord(ctx.user, ctx.client);
}

export async function updateClientProfile(
  ctx: ClientContext,
  input: {
    name: string;
    phone?: string;
    profileImage?: string;
    company?: string;
    country?: string;
    preferredContactMethod: "email" | "phone" | "whatsapp";
    timeZone?: string;
    notificationPreferences: ClientProfileRecord["notificationPreferences"];
  },
) {
  const user = await UserModel.findByIdAndUpdate(
    ctx.user._id,
    {
      name: input.name,
      phone: input.phone,
      avatarUrl: input.profileImage,
      company: input.company,
      country: input.country,
      preferredContactMethod: input.preferredContactMethod,
      timeZone: input.timeZone,
      notificationPreferences: input.notificationPreferences,
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  const client = ctx.client
    ? await ClientModel.findByIdAndUpdate(
        ctx.client._id,
        {
          name: input.name,
          phone: input.phone,
          company: input.company,
          country: input.country,
          updatedBy: ctx.user._id,
        },
        { returnDocument: "after", runValidators: true },
      )
    : null;
  return clientProfileRecord(user, client);
}

export async function getClientSecurity(ctx: ClientContext): Promise<ClientSecurityRecord> {
  const [accounts, sessions] = await Promise.all([
    AccountModel.find({ userId: ctx.user._id }).select("-tokenMetadata"),
    SessionModel.find({
      userId: ctx.user._id,
      revoked: false,
      expiresAt: { $gt: new Date() },
    }).sort({ lastUsedAt: -1 }),
  ]);
  const currentHash = sha256(ctx.token);
  return {
    authProviders: [...ctx.user.authProviders],
    activeSessions: sessions.map((session) => ({
      id: session._id.toString(),
      current: session.tokenHash === currentHash,
      expiresAt: session.expiresAt.toISOString(),
      lastUsedAt: session.lastUsedAt?.toISOString(),
      userAgent: session.userAgent ?? undefined,
      createdAt: session.createdAt.toISOString(),
    })),
    linkedAccounts: accounts
      .filter((account) => account.provider !== "local")
      .map((account) => ({
        provider: account.provider as "google" | "linkedin",
        providerEmail: account.providerEmail ?? undefined,
        createdAt: account.createdAt?.toISOString(),
      })),
    accountDeletionRequestedAt: ctx.user.accountDeletionRequestedAt?.toISOString(),
  };
}

export async function changeClientPassword(
  ctx: ClientContext,
  input: { currentPassword?: string; newPassword: string },
  request: Request,
) {
  const user = await UserModel.findById(ctx.user._id).select("+passwordHash");
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  if (
    user.passwordHash &&
    !(await verifyPassword(input.currentPassword ?? "", user.passwordHash))
  ) {
    throw new ApiError(403, "FORBIDDEN", "Current password is incorrect.");
  }
  user.passwordHash = await hashPassword(input.newPassword);
  user.authProviders = Array.from(new Set([...user.authProviders, "local"]));
  await saveDocument(user);
  await SessionModel.updateMany(
    {
      userId: user._id,
      revoked: false,
      tokenHash: { $ne: sha256(ctx.token) },
    },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
  await createClientNotification(ctx, {
    type: "account-security-alert",
    title: "Password changed",
    body: "Other sessions were revoked.",
    href: "/client/security",
    entityType: "User",
    entityId: user._id.toString(),
  });
  await writeAuditLog(request, {
    userId: user._id.toString(),
    action: "client.password_changed",
    entityType: "User",
    entityId: user._id.toString(),
  });
  return { ok: true };
}

export async function revokeOtherClientSessions(ctx: ClientContext) {
  await SessionModel.updateMany(
    {
      userId: ctx.user._id,
      revoked: false,
      tokenHash: { $ne: sha256(ctx.token) },
    },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
  return getClientSecurity(ctx);
}

export async function requestAccountDeletion(
  ctx: ClientContext,
  input: { reason?: string },
  request: Request,
) {
  ctx.user.accountDeletionRequestedAt = new Date();
  await saveDocument(ctx.user);
  await createAdminNotification({
    type: "client.account_deletion_requested",
    title: "Account deletion requested",
    body: input.reason,
    href: `/admin/users/${ctx.user._id}`,
    userId: ctx.user._id.toString(),
  });
  await createClientNotification(ctx, {
    type: "account-security-alert",
    title: "Account deletion request received",
    body: "Growavro will review retention requirements before any account data changes.",
    href: "/client/security",
  });
  await writeAuditLog(request, {
    userId: ctx.user._id.toString(),
    action: "client.account_deletion_requested",
    entityType: "User",
    entityId: ctx.user._id.toString(),
  });
  return { ok: true };
}

export async function healthSummary() {
  const env = getServerEnv();
  return {
    status: "ok",
    app: "growavro",
    production: env.isProduction,
    timestamp: new Date().toISOString(),
  };
}

export async function detailedHealth(kind?: "database" | "media" | "email" | "payment") {
  const checks: Record<string, unknown> = {};
  if (!kind || kind === "database") {
    const started = Date.now();
    try {
      const { connectMongo } = await import("@/server/db/mongodb");
      const connection = await connectMongo();
      await connection.connection.db?.admin().ping();
      checks.database = {
        configured: Boolean(getServerEnv().mongodbUri),
        readyState: connection.connection.readyState,
        ok: true,
        durationMs: Date.now() - started,
      };
    } catch {
      checks.database = {
        configured: Boolean(getServerEnv().mongodbUri),
        readyState: mongoose.connection.readyState,
        ok: false,
        durationMs: Date.now() - started,
      };
    }
  }
  if (!kind || kind === "media") {
    const { getMediaStorageHealth } = await import("@/server/services/media-storage.service");
    checks.media = getMediaStorageHealth();
  }
  if (!kind || kind === "email") {
    const env = getServerEnv();
    checks.email = {
      configured: Boolean(env.smtpHost && env.smtpUser && env.smtpPassword),
      provider: env.smtpHost ? "smtp" : "none",
    };
  }
  if (!kind || kind === "payment") {
    const env = getServerEnv();
    const razorpayConfigured = isRazorpayEnvAvailable(env);
    const mode =
      razorpayConfigured && env.razorpayKeyId?.startsWith("rzp_test_")
        ? "test"
        : razorpayConfigured && env.razorpayKeyId?.startsWith("rzp_live_")
          ? "live"
          : razorpayConfigured && env.razorpayKeyId
            ? "unknown"
            : "none";
    checks.payment = {
      configured: razorpayConfigured,
      provider: razorpayConfigured ? "razorpay" : "none",
      mode,
      webhookConfigured: razorpayConfigured,
    };
  }
  return {
    status: "ok",
    timestamp: new Date().toISOString(),
    checks,
  };
}
