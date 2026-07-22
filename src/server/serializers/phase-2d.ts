import type {
  AdminNotificationRecord,
  AdminSessionRecord,
  AdminUserRecord,
  EmployeeAccessRecord,
  InvoiceRecord,
  MaintenancePlanRecord,
  NewsletterCampaignRecord,
  NewsletterSubscriberRecord,
  PaymentRecord,
  SeoSettingsRecord,
  TrustedBrandRecord,
  WebsiteSettingsRecord,
} from "@/features/admin/phase2d-types";
import type { AccountDocument } from "@/server/models/Account";
import type { AdminNotificationDocument } from "@/server/models/AdminNotification";
import type { ClientDocument } from "@/server/models/Client";
import type { EmployeeAccessDocument } from "@/server/models/EmployeeAccess";
import type { InvoiceDocument } from "@/server/models/Invoice";
import type { MaintenancePlanDocument } from "@/server/models/MaintenancePlan";
import type { NewsletterCampaignDocument } from "@/server/models/NewsletterCampaign";
import type { NewsletterSubscriberDocument } from "@/server/models/NewsletterSubscriber";
import type { PaymentDocument } from "@/server/models/Payment";
import type { MediaAssetDocument } from "@/server/models/MediaAsset";
import type { SeoSettingsDocument } from "@/server/models/SeoSettings";
import type { SessionDocument } from "@/server/models/Session";
import type { TrustedBrandDocument } from "@/server/models/TrustedBrand";
import type { UserDocument } from "@/server/models/User";
import type { WebsiteSettingsDocument } from "@/server/models/WebsiteSettings";
import {
  normalizeAuthenticationProviderSettings,
  resolveAdminAuthenticationProviderSettings,
} from "@/lib/auth-provider-settings";
import { getServerEnv, isLinkedInEnvAvailable } from "@/server/config/env";

function iso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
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

function plainObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") return {};
  if (value instanceof Map) return Object.fromEntries(value.entries());
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

export function newsletterSubscriberRecord(
  doc: NewsletterSubscriberDocument,
): NewsletterSubscriberRecord {
  return {
    id: doc._id.toString(),
    email: doc.email,
    name: optional(doc.name),
    status: doc.status,
    source: doc.source,
    tags: doc.tags ?? [],
    verified: Boolean(doc.verified),
    consent: {
      accepted: Boolean(doc.consent?.accepted),
      acceptedAt: iso(doc.consent?.acceptedAt),
      source: optional(doc.consent?.source),
    },
    subscribedAt: iso(doc.subscribedAt),
    unsubscribedAt: iso(doc.unsubscribedAt),
    bounceReason: optional(doc.bounceReason),
    archivedAt: iso(doc.archivedAt),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function newsletterCampaignRecord(
  doc: NewsletterCampaignDocument,
): NewsletterCampaignRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    subject: doc.subject,
    previewText: optional(doc.previewText),
    content: (Array.isArray(doc.content) ? doc.content : []) as NewsletterCampaignRecord["content"],
    status: doc.status,
    audience: {
      statuses: (doc.audience?.statuses ?? [
        "active",
      ]) as NewsletterCampaignRecord["audience"]["statuses"],
      tags: doc.audience?.tags ?? [],
      sources: (doc.audience?.sources ?? []) as NewsletterCampaignRecord["audience"]["sources"],
    },
    senderName: doc.senderName,
    senderEmail: doc.senderEmail,
    replyTo: optional(doc.replyTo),
    scheduledAt: iso(doc.scheduledAt),
    sentAt: iso(doc.sentAt),
    cancelledAt: iso(doc.cancelledAt),
    statistics: {
      targeted: doc.statistics?.targeted ?? 0,
      queued: doc.statistics?.queued ?? 0,
      delivered: doc.statistics?.delivered ?? 0,
      failed: doc.statistics?.failed ?? 0,
      opened: optional(doc.statistics?.opened),
      clicked: optional(doc.statistics?.clicked),
      unsubscribed: optional(doc.statistics?.unsubscribed),
    },
    failures: (doc.failures ?? []).map((failure) => ({
      id: id(failure._id) ?? "",
      email: optional(failure.email),
      reason: optional(failure.reason),
      failedAt: iso(failure.failedAt) ?? new Date(0).toISOString(),
    })),
    archivedAt: iso(doc.archivedAt),
    createdBy: id(doc.createdBy) ?? "",
    updatedBy: id(doc.updatedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function adminSessionRecord(doc: SessionDocument): AdminSessionRecord {
  return {
    id: doc._id.toString(),
    expiresAt: iso(doc.expiresAt)!,
    lastUsedAt: iso(doc.lastUsedAt),
    userAgent: optional(doc.userAgent),
    revoked: Boolean(doc.revoked),
    revokedAt: iso(doc.revokedAt),
    createdAt: iso(doc.createdAt)!,
  };
}

export function adminUserRecord(
  doc: UserDocument,
  input: {
    accounts?: AccountDocument[];
    sessions?: SessionDocument[];
    client?: ClientDocument | null;
    employeeAccess?: EmployeeAccessDocument | null;
  } = {},
): AdminUserRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    avatarUrl: optional(doc.avatarUrl),
    role: doc.role,
    status: doc.status,
    authProviders: doc.authProviders,
    emailVerified: Boolean(doc.emailVerified),
    lastLoginAt: iso(doc.lastLoginAt),
    linkedProviders: (input.accounts ?? []).map((account) => ({
      provider: account.provider,
      providerEmail: optional(account.providerEmail),
      createdAt: iso(account.createdAt),
    })),
    sessions: (input.sessions ?? []).map(adminSessionRecord),
    clientId: input.client?._id.toString(),
    employeeAccess: input.employeeAccess
      ? employeeAccessRecord(input.employeeAccess, doc)
      : undefined,
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function employeeAccessRecord(
  doc: EmployeeAccessDocument,
  user?: UserDocument | null,
): EmployeeAccessRecord {
  return {
    id: doc._id.toString(),
    userId: id(doc.userId) ?? "",
    userName: user?.name ?? "Employee",
    userEmail: user?.email ?? "",
    department: optional(doc.department),
    permissions: (doc.permissions ?? []) as EmployeeAccessRecord["permissions"],
    active: Boolean(doc.active),
    lastLoginAt: iso(user?.lastLoginAt),
    createdBy: id(doc.createdBy) ?? "",
    updatedBy: id(doc.updatedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function paymentRecord(doc: PaymentDocument): PaymentRecord {
  return {
    id: doc._id.toString(),
    clientId: id(doc.clientId),
    projectId: id(doc.projectId),
    invoiceId: id(doc.invoiceId),
    amount: doc.amount,
    currency: doc.currency,
    method: doc.method,
    provider: optional(doc.provider),
    providerTransactionId: optional(doc.providerTransactionId),
    status: doc.status,
    paidAt: iso(doc.paidAt),
    failedAt: iso(doc.failedAt),
    refundedAmount: doc.refundedAmount ?? 0,
    dueDate: iso(doc.dueDate),
    notes: optional(doc.notes),
    receiptMediaId: id(doc.receiptMediaId),
    recordedBy: id(doc.recordedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function invoiceRecord(doc: InvoiceDocument): InvoiceRecord {
  return {
    id: doc._id.toString(),
    invoiceNumber: doc.invoiceNumber,
    clientId: id(doc.clientId) ?? "",
    projectId: id(doc.projectId),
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
    discountType: optional(doc.discountType),
    discountValue: optional(doc.discountValue),
    discountTotal: doc.discountTotal,
    total: doc.total,
    amountPaid: doc.amountPaid,
    amountDue: doc.amountDue,
    currency: doc.currency,
    status: doc.status,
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
    internalNotes: optional(doc.internalNotes),
    createdBy: id(doc.createdBy) ?? "",
    updatedBy: id(doc.updatedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function maintenancePlanRecord(doc: MaintenancePlanDocument): MaintenancePlanRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    clientId: id(doc.clientId) ?? "",
    projectId: id(doc.projectId),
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
    internalNotes: optional(doc.internalNotes),
    clientNotes: optional(doc.clientNotes),
    invoiceIds: (doc.invoiceIds ?? []).map((value) => value.toString()),
    paymentIds: (doc.paymentIds ?? []).map((value) => value.toString()),
    createdBy: id(doc.createdBy) ?? "",
    updatedBy: id(doc.updatedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function seoSettingsRecord(doc: SeoSettingsDocument): SeoSettingsRecord {
  return {
    id: doc._id.toString(),
    defaultTitle: doc.defaultTitle ?? "Growavro",
    defaultDescription: doc.defaultDescription ?? "Growavro digital services.",
    defaultOgImage: doc.defaultOgImage ?? "/images/growavro-og-cover.png",
    defaultTwitterCard: doc.defaultTwitterCard ?? "summary_large_image",
    canonicalBaseUrl: doc.canonicalBaseUrl ?? "",
    siteName: doc.siteName ?? "Growavro",
    titleTemplate: doc.titleTemplate ?? "%s - Growavro",
    organization: plainObject(doc.organization),
    professionalService: plainObject(doc.professionalService),
    verification: plainObject(doc.verification),
    indexing: plainObject(doc.indexing),
    pages: plainObject(doc.pages) as SeoSettingsRecord["pages"],
    updatedAt: iso(doc.updatedAt),
  };
}

export function websiteSettingsRecord(doc: WebsiteSettingsDocument): WebsiteSettingsRecord {
  const env = getServerEnv();
  const authentication = normalizeAuthenticationProviderSettings(doc.authentication);
  return {
    id: doc._id.toString(),
    general: plainObject(doc.general),
    branding: plainObject(doc.branding),
    socialProfiles: plainObject(doc.socialProfiles),
    forms: plainObject(doc.forms),
    footer: plainObject(doc.footer),
    featureFlags: plainObject(doc.featureFlags),
    authentication: resolveAdminAuthenticationProviderSettings(authentication, {
      googleConfigured: Boolean(
        env.googleClientId && env.googleClientSecret && env.googleCallbackUrl,
      ),
      linkedinConfigured: isLinkedInEnvAvailable(env),
    }),
    maintenanceMode: plainObject(doc.maintenanceMode),
    updatedAt: iso(doc.updatedAt),
  };
}

function trustedBrandLogoRecord(doc: MediaAssetDocument | undefined) {
  if (!doc) return undefined;
  return {
    mediaId: doc._id.toString(),
    url: doc.publicUrl,
    altText: doc.altText ?? "",
    fileName: doc.fileName,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    width: doc.width ?? undefined,
    height: doc.height ?? undefined,
  };
}

export function trustedBrandRecord(
  doc: TrustedBrandDocument,
  logoMedia?: MediaAssetDocument,
): TrustedBrandRecord {
  const resolvedLogo = trustedBrandLogoRecord(logoMedia);
  return {
    id: doc._id.toString(),
    name: doc.name,
    logoMediaId: id(doc.logoMediaId),
    logoMedia: resolvedLogo,
    logoUrl: resolvedLogo?.url ?? optional(doc.logoUrl),
    legacyLogoUrl: optional(doc.logoUrl),
    websiteUrl: optional(doc.websiteUrl),
    altText: doc.altText,
    active: Boolean(doc.active),
    displayOrder: doc.displayOrder ?? 0,
    openInNewTab: Boolean(doc.openInNewTab),
    createdBy: id(doc.createdBy) ?? "",
    updatedBy: id(doc.updatedBy) ?? "",
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function adminNotificationRecord(doc: AdminNotificationDocument): AdminNotificationRecord {
  return {
    id: doc._id.toString(),
    recipientRole: optional(doc.recipientRole),
    recipientUserId: id(doc.recipientUserId),
    recipientEmployeeAccessId: id(doc.recipientEmployeeAccessId),
    module: optional(doc.module),
    entityType: optional(doc.entityType),
    entityId: id(doc.entityId),
    type: doc.type,
    title: doc.title,
    body: doc.sensitive ? undefined : optional(doc.body),
    href: doc.href,
    sensitive: Boolean(doc.sensitive),
    readAt: iso(doc.readAt),
    expiresAt: iso(doc.expiresAt),
    createdAt: iso(doc.createdAt)!,
  };
}
