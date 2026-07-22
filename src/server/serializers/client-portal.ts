import type {
  ClientDeliveryApprovalRecord,
  ClientDeliveryFileRecord,
  ClientDeliveryMilestoneRecord,
  ClientDeliveryRecord,
  ClientInvoiceRecord,
  ClientMaintenancePlanRecord,
  ClientMediaReferenceRecord,
  ClientNotificationRecord,
  ClientPaymentRecord,
  ClientProfileRecord,
  ClientProjectRecord,
  ClientRevisionRequestRecord,
  ClientSupportTicketRecord,
} from "@/features/client/types";
import type { ClientDocument } from "@/server/models/Client";
import type { ClientNotificationDocument } from "@/server/models/ClientNotification";
import type { DeliveryDocument } from "@/server/models/Delivery";
import type { InvoiceDocument } from "@/server/models/Invoice";
import type { MaintenancePlanDocument } from "@/server/models/MaintenancePlan";
import type { PaymentDocument } from "@/server/models/Payment";
import type { ProjectDocument } from "@/server/models/Project";
import type { SupportTicketDocument } from "@/server/models/SupportTicket";
import type { UserDocument } from "@/server/models/User";

function iso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

function dateOnly(value: Date | string | null | undefined): string | undefined {
  return iso(value)?.slice(0, 10);
}

function id(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "object" && "_id" in value && value._id) return String(value._id);
  return String(value);
}

function optional<T>(value: T | null | undefined): T | undefined {
  return value ?? undefined;
}

function projectTitle(projects: ProjectDocument[], projectId: unknown): string | undefined {
  const target = id(projectId);
  return projects.find((project) => project._id.toString() === target)?.title;
}

export function clientProfileRecord(
  user: UserDocument,
  client: ClientDocument | null,
): ClientProfileRecord {
  return {
    userId: user._id.toString(),
    clientId: client?._id.toString() ?? "",
    name: user.name,
    email: user.email,
    phone: optional(user.phone ?? client?.phone),
    profileImage: optional(user.avatarUrl),
    company: optional(user.company ?? client?.company),
    country: optional(user.country ?? client?.country),
    preferredContactMethod: user.preferredContactMethod ?? "email",
    timeZone: optional(user.timeZone),
    notificationPreferences: {
      projectUpdates: user.notificationPreferences?.projectUpdates ?? true,
      invoices: user.notificationPreferences?.invoices ?? true,
      payments: user.notificationPreferences?.payments ?? true,
      maintenance: user.notificationPreferences?.maintenance ?? true,
      support: user.notificationPreferences?.support ?? true,
      security: user.notificationPreferences?.security ?? true,
      email: user.notificationPreferences?.email ?? true,
    },
    authProviders: [...user.authProviders],
  };
}

export function clientProjectRecord(
  doc: ProjectDocument,
  delivery?: DeliveryDocument | null,
): ClientProjectRecord {
  const visibleMilestones = (delivery?.milestones ?? [])
    .filter((milestone) => milestone.clientVisible)
    .sort((a, b) => (b.completedAt?.getTime?.() ?? 0) - (a.completedAt?.getTime?.() ?? 0));
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    service: doc.services[0] ?? doc.industry ?? "Project",
    services: doc.services ?? [],
    status: doc.status,
    progress: doc.progress ?? 0,
    startDate: dateOnly(doc.startDate)!,
    expectedDeliveryDate: dateOnly(doc.expectedDeliveryDate)!,
    lastUpdatedDate: iso(doc.updatedAt)!,
    summary: optional(doc.summary),
    scope: optional(doc.description || doc.solution || doc.challenge),
    approvedServices: doc.services ?? [],
    clientNotes: optional(doc.clientNotes),
    latestMilestone: visibleMilestones[0]?.title,
    projectManager: "Growavro Delivery Team",
    liveUrl: optional(doc.liveUrl),
    appUrl: optional(doc.appUrl),
  };
}

function mediaReferenceRecord(value: unknown): ClientMediaReferenceRecord {
  const row = value as {
    _id?: unknown;
    mediaId?: unknown;
    name?: string;
    url?: string;
    mimeType?: string;
    sizeBytes?: number;
  };
  return {
    id: id(row._id),
    mediaId: id(row.mediaId),
    name: optional(row.name),
    url: optional(row.url),
    mimeType: optional(row.mimeType),
    sizeBytes: optional(row.sizeBytes),
  };
}

function deliveryMilestoneRecord(
  milestone: DeliveryDocument["milestones"][number],
): ClientDeliveryMilestoneRecord {
  return {
    id: milestone._id?.toString() ?? "",
    title: milestone.title,
    description: optional(milestone.description),
    status: milestone.status,
    dueDate: dateOnly(milestone.dueDate),
    completedAt: iso(milestone.completedAt),
    progress: milestone.progress ?? 0,
    notes: optional(milestone.notes),
  };
}

function revisionRequestRecord(
  revision: DeliveryDocument["revisionRequests"][number],
): ClientRevisionRequestRecord {
  const description = revision.description || revision.note;
  return {
    id: revision._id?.toString() ?? "",
    category: revision.category ?? "general",
    description,
    priority: revision.priority ?? "normal",
    status: revision.status ?? (revision.resolved ? "resolved" : "submitted"),
    createdAt: iso(revision.createdAt)!,
    resolvedAt: iso(revision.resolvedAt),
    attachments: (revision.attachments ?? []).map(mediaReferenceRecord),
  };
}

function approvalActionRecord(
  action: DeliveryDocument["approvalActions"][number],
): ClientDeliveryApprovalRecord {
  return {
    id: action._id?.toString() ?? "",
    type: action.type,
    milestoneId: id(action.milestoneId),
    comment: optional(action.comment),
    createdAt: iso(action.createdAt)!,
  };
}

function deliveryFileRecord(file: DeliveryDocument["files"][number]): ClientDeliveryFileRecord {
  const privateCategory = file.category === "credentials";
  return {
    id: file._id?.toString() ?? "",
    name: file.name,
    type: file.type,
    sizeKB: file.sizeKB,
    category: file.category,
    downloadUrl: privateCategory ? undefined : optional(file.storageUrl),
    addedAt: iso(file.addedAt)!,
  };
}

export function clientDeliveryRecord(
  doc: DeliveryDocument,
  projects: ProjectDocument[] = [],
): ClientDeliveryRecord {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    projectTitle: projectTitle(projects, doc.projectId),
    overallProgress: doc.overallProgress ?? 0,
    status: optional(doc.status),
    readyForReview: Boolean(doc.readyForReview),
    finalApprovedAt: iso(doc.finalApprovedAt),
    completionConfirmedAt: iso(doc.completionConfirmedAt),
    deliveryDate: dateOnly(doc.deliveryDate),
    liveWebsiteUrl: optional(doc.liveWebsiteUrl),
    appDownloadUrl: optional(doc.appDownloadUrl),
    deploymentDetails: optional(doc.deploymentDetails),
    hostingDetails: optional(doc.hostingDetails),
    clientInstructions: optional(doc.clientInstructions),
    milestones: (doc.milestones ?? [])
      .filter((milestone) => milestone.clientVisible)
      .map(deliveryMilestoneRecord),
    revisionRequests: (doc.revisionRequests ?? []).map(revisionRequestRecord),
    approvalActions: (doc.approvalActions ?? []).map(approvalActionRecord),
    files: (doc.files ?? [])
      .filter((file) => file.category !== "credentials")
      .map(deliveryFileRecord),
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function clientInvoiceRecord(
  doc: InvoiceDocument,
  projects: ProjectDocument[] = [],
): ClientInvoiceRecord {
  const status = doc.status === "draft" ? "sent" : doc.status;
  return {
    id: doc._id.toString(),
    invoiceNumber: doc.invoiceNumber,
    projectId: id(doc.projectId),
    projectTitle: projectTitle(projects, doc.projectId),
    lineItems: (doc.lineItems ?? []).map((item) => ({
      id: id(item._id),
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate ?? 0,
      amount: item.amount,
    })),
    subtotal: doc.subtotal,
    taxTotal: doc.taxTotal,
    discountTotal: doc.discountTotal,
    total: doc.total,
    amountPaid: doc.amountPaid,
    amountDue: doc.amountDue,
    currency: doc.currency,
    status: status as ClientInvoiceRecord["status"],
    issueDate: iso(doc.issueDate)!,
    dueDate: iso(doc.dueDate)!,
    sentAt: iso(doc.sentAt),
    viewedAt: iso(doc.viewedAt),
    paidAt: iso(doc.paidAt),
    billingDetails: {
      billingName: doc.billingDetails.billingName,
      billingEmail: optional(doc.billingDetails.billingEmail),
      company: optional(doc.billingDetails.company),
      address: optional(doc.billingDetails.address),
      taxId: optional(doc.billingDetails.taxId),
      country: optional(doc.billingDetails.country),
    },
    notes: optional(doc.notes),
    terms: optional(doc.terms),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function clientPaymentRecord(
  doc: PaymentDocument,
  invoices: InvoiceDocument[] = [],
): ClientPaymentRecord {
  const invoiceId = id(doc.invoiceId);
  return {
    id: doc._id.toString(),
    projectId: id(doc.projectId),
    invoiceId,
    invoiceNumber: invoices.find((invoice) => invoice._id.toString() === invoiceId)?.invoiceNumber,
    amount: doc.amount,
    currency: doc.currency,
    method: doc.method,
    provider: optional(doc.provider),
    providerTransactionId: optional(doc.providerTransactionId),
    status: doc.status,
    paidAt: iso(doc.paidAt),
    failedAt: iso(doc.failedAt),
    refundedAmount: doc.refundedAmount ?? 0,
    receiptMediaId: id(doc.receiptMediaId),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function clientMaintenancePlanRecord(
  doc: MaintenancePlanDocument,
  projects: ProjectDocument[] = [],
): ClientMaintenancePlanRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    projectId: id(doc.projectId),
    projectTitle: projectTitle(projects, doc.projectId),
    description: doc.description,
    includedServices: doc.includedServices ?? [],
    billingCycle: doc.billingCycle,
    amount: doc.amount,
    currency: doc.currency,
    startDate: iso(doc.startDate)!,
    renewalDate: iso(doc.renewalDate),
    endDate: iso(doc.endDate),
    status: doc.status,
    supportHours: optional(doc.supportHours),
    responseSla: optional(doc.responseSla),
    clientNotes: optional(doc.clientNotes),
    invoiceIds: (doc.invoiceIds ?? []).map((value) => value.toString()),
    paymentIds: (doc.paymentIds ?? []).map((value) => value.toString()),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function clientSupportTicketRecord(doc: SupportTicketDocument): ClientSupportTicketRecord {
  return {
    id: doc._id.toString(),
    projectId: id(doc.projectId),
    maintenancePlanId: id(doc.maintenancePlanId),
    subject: doc.subject,
    category: doc.category,
    priority: doc.priority,
    status: doc.status,
    messages: (doc.messages ?? [])
      .filter((message) => message.visibility !== "internal")
      .map((message) => ({
        id: message._id?.toString() ?? "",
        authorType: message.authorType,
        body: message.body,
        attachments: (message.attachments ?? []).map(mediaReferenceRecord),
        createdAt: iso(message.createdAt)!,
      })),
    attachments: (doc.attachments ?? []).map(mediaReferenceRecord),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
    resolvedAt: iso(doc.resolvedAt),
    closedAt: iso(doc.closedAt),
  };
}

export function clientNotificationRecord(
  doc: ClientNotificationDocument,
): ClientNotificationRecord {
  return {
    id: doc._id.toString(),
    recipientRole: optional(doc.recipientRole),
    recipientUserId: id(doc.recipientUserId),
    module: optional(doc.module),
    type: doc.type,
    title: doc.title,
    body: optional(doc.body),
    href: doc.href,
    entityType: optional(doc.entityType),
    entityId: id(doc.entityId),
    readAt: iso(doc.readAt),
    expiresAt: iso(doc.expiresAt),
    createdAt: iso(doc.createdAt)!,
  };
}
