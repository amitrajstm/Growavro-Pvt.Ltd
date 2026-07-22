import mongoose from "mongoose";

import type {
  AnalyticsSummaryRecord,
  EmployeeAccessRecord,
  SubscriberSource,
  SubscriberStatus,
} from "@/features/admin/phase2d-types";
import {
  EMPLOYEE_PRESETS,
  normalizeEmployeePermissions,
  permissionAllows,
  type EmployeePreset,
  type PermissionModule,
} from "@/lib/employee-permissions";
import { ApiError } from "@/server/http/errors";
import { AccountModel } from "@/server/models/Account";
import { AdminNotificationModel } from "@/server/models/AdminNotification";
import { BlogPostModel } from "@/server/models/BlogPost";
import { ClientModel } from "@/server/models/Client";
import { ContactSubmissionModel } from "@/server/models/ContactSubmission";
import { EmployeeAccessModel } from "@/server/models/EmployeeAccess";
import { LeadModel } from "@/server/models/Lead";
import { MediaAssetModel } from "@/server/models/MediaAsset";
import { NewsletterCampaignModel } from "@/server/models/NewsletterCampaign";
import { NewsletterSubscriberModel } from "@/server/models/NewsletterSubscriber";
import { InvoiceModel, type InvoiceDocument } from "@/server/models/Invoice";
import { MaintenancePlanModel } from "@/server/models/MaintenancePlan";
import { PaymentModel, type PaymentDocument } from "@/server/models/Payment";
import { ProjectModel } from "@/server/models/Project";
import { QuoteRequestModel } from "@/server/models/QuoteRequest";
import { SeoSettingsModel } from "@/server/models/SeoSettings";
import { SessionModel } from "@/server/models/Session";
import { TeamMemberModel } from "@/server/models/TeamMember";
import { TestimonialModel } from "@/server/models/Testimonial";
import { TrustedBrandModel, type TrustedBrandDocument } from "@/server/models/TrustedBrand";
import { UserModel } from "@/server/models/User";
import {
  adminNotificationRecord,
  adminUserRecord,
  employeeAccessRecord,
  invoiceRecord,
  maintenancePlanRecord,
  newsletterCampaignRecord,
  newsletterSubscriberRecord,
  paymentRecord,
  seoSettingsRecord,
  trustedBrandRecord,
  websiteSettingsRecord,
} from "@/server/serializers/phase-2d";
import { getMediaStorageHealth } from "@/server/services/media-storage.service";
import { sendGenericEmail } from "@/server/services/email.service";
import { getClientIp } from "@/server/security/rate-limit";
import { normalizeAuthenticationProviderSettings } from "@/lib/auth-provider-settings";
import { hmac, normalizeEmail, randomToken, sha256 } from "@/server/utils/crypto";
import type {
  campaignInputSchema,
  invoiceInputSchema,
  maintenancePlanInputSchema,
  paymentInputSchema,
  seoSettingsSchema,
  subscriberInputSchema,
  websiteSettingsSchema,
  employeeAccessInputSchema,
  employeeAccessPatchSchema,
  trustedBrandInputSchema,
  trustedBrandPatchSchema,
} from "@/server/validation/phase-2d";
import { WebsiteSettingsModel } from "@/server/models/WebsiteSettings";
import type { AuthSessionContext } from "@/server/services/session.service";
import type { z } from "zod";

const { Types } = mongoose;

export interface Phase2DListOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  source?: string;
  sort?: string;
  role?: string;
  provider?: string;
  verified?: boolean;
  range?: string;
  from?: string;
  to?: string;
}

type SubscriberInput = z.infer<typeof subscriberInputSchema>;
type CampaignInput = z.infer<typeof campaignInputSchema>;
type PaymentInput = z.infer<typeof paymentInputSchema>;
type InvoiceInput = z.infer<typeof invoiceInputSchema>;
type MaintenanceInput = z.infer<typeof maintenancePlanInputSchema>;
type SeoSettingsInput = z.infer<typeof seoSettingsSchema>;
type WebsiteSettingsInput = z.infer<typeof websiteSettingsSchema>;
type EmployeeAccessInput = z.infer<typeof employeeAccessInputSchema>;
type EmployeeAccessPatch = z.infer<typeof employeeAccessPatchSchema>;
type TrustedBrandInput = z.infer<typeof trustedBrandInputSchema>;
type TrustedBrandPatch = z.infer<typeof trustedBrandPatchSchema>;

function paging(options: Phase2DListOptions) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function objectId(value: unknown) {
  return typeof value === "string" && value ? new Types.ObjectId(value) : undefined;
}

function dateValue(value: unknown): Date | undefined {
  if (!value || typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return [
    ...new Set(
      tags
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function searchOr(search: string | undefined, fields: string[]) {
  const normalized = cleanString(search);
  if (!normalized) return {};
  const regex = new RegExp(escapeRegExp(normalized), "i");
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

function optionalDatePatch(input: Record<string, unknown>, keys: string[]) {
  const patch = { ...input };
  keys.forEach((key) => {
    if (key in patch) patch[key] = dateValue(patch[key]);
  });
  return patch;
}

async function createNotification(input: {
  type: string;
  title: string;
  body?: string;
  href: string;
  userId?: string;
  sensitive?: boolean;
  recipientRole?: "admin" | "employee";
  recipientUserId?: string;
  recipientEmployeeAccessId?: string;
  module?: PermissionModule;
  entityType?: string;
  entityId?: string;
  expiresAt?: Date;
}) {
  await AdminNotificationModel.create({
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href,
    createdBy: input.userId,
    sensitive: input.sensitive,
    recipientRole: input.recipientRole ?? "admin",
    recipientUserId: objectId(input.recipientUserId),
    recipientEmployeeAccessId: objectId(input.recipientEmployeeAccessId),
    module: input.module,
    entityType: input.entityType,
    entityId: objectId(input.entityId),
    expiresAt: input.expiresAt,
  }).catch(() => undefined);
}

function activeNotificationFilter() {
  return {
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  };
}

function permittedNotificationModules(session: AuthSessionContext): PermissionModule[] {
  return (session.employeeAccess?.permissions ?? [])
    .filter((permission) =>
      permissionAllows(session.employeeAccess?.permissions, permission.module, "view"),
    )
    .map((permission) => permission.module);
}

function adminNotificationVisibilityFilter(session: AuthSessionContext): Record<string, unknown> {
  if (session.user.role === "admin") {
    return {
      $and: [
        activeNotificationFilter(),
        {
          $or: [
            { recipientRole: "admin" },
            { recipientRole: { $exists: false } },
            { recipientUserId: session.user._id },
          ],
        },
      ],
    };
  }

  if (session.user.role === "employee" && session.employeeAccess?.active) {
    const modules = permittedNotificationModules(session);
    const directFilters: Record<string, unknown>[] = [
      { recipientRole: "employee", recipientUserId: session.user._id },
      { recipientRole: "employee", recipientEmployeeAccessId: session.employeeAccess._id },
    ];
    const moduleFilters: Record<string, unknown>[] = modules.length
      ? [
          {
            recipientRole: "employee",
            module: { $in: modules },
            sensitive: { $ne: true },
            recipientUserId: { $exists: false },
            recipientEmployeeAccessId: { $exists: false },
          },
        ]
      : [];

    return {
      $and: [activeNotificationFilter(), { $or: [...directFilters, ...moduleFilters] }],
    };
  }

  return { _id: null };
}

function rejectSecretKeys(value: unknown, path: string[] = []) {
  if (!value || typeof value !== "object") return;
  Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
    const lower = key.toLowerCase();
    if (
      lower.includes("password") ||
      lower.includes("secret") ||
      lower.includes("privatekey") ||
      lower.includes("private_key")
    ) {
      throw new ApiError(
        400,
        "BAD_REQUEST",
        `Settings cannot store secrets. Remove ${[...path, key].join(".")}.`,
      );
    }
    rejectSecretKeys(child, [...path, key]);
  });
}

// Newsletter subscribers ---------------------------------------------------

export async function subscribeToNewsletter(
  input: {
    email: string;
    name?: string;
    source: string;
    consentAccepted: boolean;
    consentSource?: string;
  },
  request: Request,
) {
  const email = normalizeEmail(input.email);
  const existing = await NewsletterSubscriberModel.findOne({ emailNormalized: email });
  if (existing) {
    if (existing.status === "active" || existing.status === "pending") return { ok: true };
    return { ok: true };
  }

  const doubleOptIn = process.env.NEWSLETTER_DOUBLE_OPT_IN === "true";
  const token = doubleOptIn ? randomToken(32) : undefined;
  const now = new Date();
  await NewsletterSubscriberModel.create({
    email,
    emailNormalized: email,
    name: input.name,
    source: input.source as SubscriberSource,
    status: doubleOptIn ? "pending" : "active",
    verified: !doubleOptIn,
    verificationTokenHash: token ? sha256(token) : undefined,
    verificationExpiresAt: token ? new Date(Date.now() + 1000 * 60 * 60 * 24) : undefined,
    subscribedAt: doubleOptIn ? undefined : now,
    consent: {
      accepted: input.consentAccepted,
      acceptedAt: input.consentAccepted ? now : undefined,
      source: input.consentSource,
      ipHash: hmac(getClientIp(request), "newsletter-consent-ip"),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
  });
  await createNotification({
    type: "newsletter.subscriber_created",
    title: "New newsletter subscriber",
    body: email,
    href: "/admin/newsletter/subscribers",
  });
  return { ok: true };
}

export async function listNewsletterSubscribers(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["email", "name", "tags"]),
    ...(options.status ? { status: options.status } : {}),
    ...(options.source ? { source: options.source } : {}),
  };
  const sort: Record<string, 1 | -1> =
    options.sort === "subscribed"
      ? { subscribedAt: -1 }
      : options.sort === "email"
        ? { email: 1 }
        : { updatedAt: -1 };
  const [rows, total] = await Promise.all([
    NewsletterSubscriberModel.find(filter).sort(sort).skip(skip).limit(pageSize),
    NewsletterSubscriberModel.countDocuments(filter),
  ]);
  return { rows: rows.map(newsletterSubscriberRecord), page, pageSize, total };
}

export async function getNewsletterSubscriber(id: string) {
  const doc = await NewsletterSubscriberModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter subscriber not found.");
  return newsletterSubscriberRecord(doc);
}

export async function createNewsletterSubscriber(input: SubscriberInput, userId: string) {
  const email = normalizeEmail(input.email);
  const now = new Date();
  const doc = await NewsletterSubscriberModel.create({
    email,
    emailNormalized: email,
    name: input.name,
    status: input.status,
    source: input.source,
    tags: normalizeTags(input.tags),
    verified: input.verified,
    subscribedAt: ["active", "pending"].includes(input.status) ? now : undefined,
    unsubscribedAt: input.status === "unsubscribed" ? now : undefined,
    consent: {
      accepted: input.consentAccepted,
      acceptedAt: input.consentAccepted ? now : undefined,
      source: "admin",
    },
    createdBy: userId,
    updatedBy: userId,
  });
  return newsletterSubscriberRecord(doc);
}

export async function updateNewsletterSubscriber(
  id: string,
  input: Partial<SubscriberInput>,
  userId: string,
) {
  const patch: Record<string, unknown> = { ...input, updatedBy: userId };
  if (input.email) {
    patch.email = normalizeEmail(input.email);
    patch.emailNormalized = patch.email;
  }
  if ("tags" in input) patch.tags = normalizeTags(input.tags);
  if (input.status === "active") patch.subscribedAt = new Date();
  if (input.status === "unsubscribed") patch.unsubscribedAt = new Date();
  if ("consentAccepted" in input) {
    patch.consent = {
      accepted: input.consentAccepted,
      acceptedAt: input.consentAccepted ? new Date() : undefined,
      source: "admin",
    };
  }
  const doc = await NewsletterSubscriberModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter subscriber not found.");
  return newsletterSubscriberRecord(doc);
}

export async function bulkNewsletterSubscribers(input: {
  ids: string[];
  tag?: string;
  status?: string;
  delete?: boolean;
}) {
  if (input.delete) {
    await NewsletterSubscriberModel.deleteMany({ _id: { $in: input.ids } });
    return;
  }
  const patch: Record<string, unknown> = {};
  if (input.status) {
    patch.status = input.status;
    if (input.status === "unsubscribed") patch.unsubscribedAt = new Date();
    if (input.status === "active") patch.subscribedAt = new Date();
  }
  const update: Record<string, unknown> = {};
  if (Object.keys(patch).length) update.$set = patch;
  if (input.tag) update.$addToSet = { tags: input.tag.trim().toLowerCase() };
  if (Object.keys(update).length)
    await NewsletterSubscriberModel.updateMany({ _id: { $in: input.ids } }, update);
}

export async function unsubscribeNewsletter(email: string) {
  const normalized = normalizeEmail(email);
  await NewsletterSubscriberModel.updateOne(
    { emailNormalized: normalized, status: { $ne: "unsubscribed" } },
    { $set: { status: "unsubscribed", unsubscribedAt: new Date() } },
  );
  return { ok: true };
}

// Newsletter campaigns -----------------------------------------------------

function campaignAudienceFilter(audience: CampaignInput["audience"]) {
  const filter: Record<string, unknown> = {
    status: { $in: audience.statuses?.length ? audience.statuses : ["active"] },
  };
  if (audience.tags?.length) filter.tags = { $in: normalizeTags(audience.tags) };
  if (audience.sources?.length) filter.source = { $in: audience.sources };
  return filter;
}

async function estimatedCampaignRecipients(audience: CampaignInput["audience"]) {
  return NewsletterSubscriberModel.countDocuments(campaignAudienceFilter(audience));
}

export async function listNewsletterCampaigns(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "subject", "previewText"]),
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total] = await Promise.all([
    NewsletterCampaignModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    NewsletterCampaignModel.countDocuments(filter),
  ]);
  return { rows: rows.map(newsletterCampaignRecord), page, pageSize, total };
}

export async function getNewsletterCampaign(id: string) {
  const doc = await NewsletterCampaignModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  return newsletterCampaignRecord(doc);
}

function normalizeCampaignInput(input: Partial<CampaignInput>, userId: string) {
  const audience = {
    statuses: (input.audience?.statuses?.length
      ? input.audience.statuses
      : ["active"]) as SubscriberStatus[],
    tags: normalizeTags(input.audience?.tags ?? []),
    sources: (input.audience?.sources ?? []) as SubscriberSource[],
  } satisfies CampaignInput["audience"];
  return {
    ...input,
    audience,
    scheduledAt: dateValue(input.scheduledAt),
    replyTo: cleanString(input.replyTo),
    updatedBy: userId,
  };
}

export async function createNewsletterCampaign(input: CampaignInput, userId: string) {
  const normalized = normalizeCampaignInput(input, userId);
  const targeted = await estimatedCampaignRecipients(normalized.audience);
  const doc = await NewsletterCampaignModel.create({
    ...normalized,
    statistics: { targeted, queued: 0, delivered: 0, failed: 0 },
    createdBy: userId,
  });
  return newsletterCampaignRecord(doc);
}

export async function updateNewsletterCampaign(
  id: string,
  input: Partial<CampaignInput>,
  userId: string,
) {
  const existing = await NewsletterCampaignModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  if (!["draft", "scheduled", "cancelled", "failed"].includes(existing.status)) {
    throw new ApiError(409, "CONFLICT", "Sent or sending campaigns cannot be edited.");
  }
  const normalized = normalizeCampaignInput(input, userId);
  const audience = normalized.audience ?? existing.audience;
  const targeted = await estimatedCampaignRecipients(audience);
  const doc = await NewsletterCampaignModel.findByIdAndUpdate(
    id,
    { ...normalized, "statistics.targeted": targeted },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  return newsletterCampaignRecord(doc);
}

export async function deleteNewsletterCampaign(id: string) {
  const existing = await NewsletterCampaignModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  if (existing.status !== "draft") {
    throw new ApiError(409, "CONFLICT", "Only draft campaigns can be deleted.");
  }
  await existing.deleteOne();
}

export async function duplicateNewsletterCampaign(id: string, userId: string) {
  const existing = await NewsletterCampaignModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  const copy = existing.toObject();
  delete (copy as { _id?: unknown })._id;
  const doc = await NewsletterCampaignModel.create({
    ...copy,
    name: `${existing.name} (Copy)`,
    status: "draft",
    scheduledAt: undefined,
    sentAt: undefined,
    cancelledAt: undefined,
    statistics: { targeted: 0, queued: 0, delivered: 0, failed: 0 },
    failures: [],
    createdBy: userId,
    updatedBy: userId,
  });
  return newsletterCampaignRecord(doc);
}

export async function scheduleNewsletterCampaign(id: string, scheduledAt: string, userId: string) {
  const date = dateValue(scheduledAt);
  if (!date || date <= new Date()) {
    throw new ApiError(400, "BAD_REQUEST", "Schedule the campaign for a future date.");
  }
  const doc = await NewsletterCampaignModel.findByIdAndUpdate(
    id,
    { status: "scheduled", scheduledAt: date, cancelledAt: undefined, updatedBy: userId },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  await createNotification({
    type: "campaign.scheduled",
    title: "Campaign scheduled",
    body: doc.name,
    href: `/admin/newsletter/campaigns/${doc._id}`,
    userId,
  });
  return newsletterCampaignRecord(doc);
}

export async function cancelNewsletterCampaign(id: string, userId: string) {
  const doc = await NewsletterCampaignModel.findByIdAndUpdate(
    id,
    { status: "cancelled", cancelledAt: new Date(), updatedBy: userId },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  return newsletterCampaignRecord(doc);
}

export async function sendCampaignTest(id: string, email: string) {
  const doc = await NewsletterCampaignModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Newsletter campaign not found.");
  const html = `<div style="font-family:Inter,Arial,sans-serif"><h1>${escapeHtml(
    doc.subject,
  )}</h1>${(doc.content ?? [])
    .map((block) => emailBlockToHtml(block as Record<string, unknown>))
    .join("")}</div>`;
  const delivered = await sendGenericEmail({
    to: email,
    subject: `[Test] ${doc.subject}`,
    text: `${doc.subject}\n\n${doc.previewText ?? ""}`,
    html,
  });
  return {
    ok: true,
    delivered: delivered.delivered,
    message: delivered.delivered
      ? "Test email sent."
      : "SMTP is not configured, so the test email was not delivered.",
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function emailBlockToHtml(block: Record<string, unknown>) {
  const type = typeof block.type === "string" ? block.type : "paragraph";
  const text = typeof block.text === "string" ? escapeHtml(block.text) : "";
  const url = typeof block.url === "string" ? block.url : "";
  if (type === "heading") return `<h2>${text}</h2>`;
  if (type === "button" && url) {
    return `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#16A34A;color:white;padding:10px 16px;border-radius:6px;text-decoration:none">${text || "Open"}</a></p>`;
  }
  if (type === "divider") return "<hr />";
  return `<p>${text}</p>`;
}

// User management ----------------------------------------------------------

export async function listAdminUsers(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "email"]),
    ...(options.role ? { role: options.role } : {}),
    ...(options.status ? { status: options.status } : {}),
    ...(options.verified !== undefined ? { emailVerified: options.verified } : {}),
    ...(options.provider ? { authProviders: options.provider } : {}),
  };
  const rows = await UserModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize);
  const total = await UserModel.countDocuments(filter);
  const accounts = await AccountModel.find({ userId: { $in: rows.map((row) => row._id) } }).select(
    "-tokenMetadata",
  );
  const accessRecords = await EmployeeAccessModel.find({
    userId: { $in: rows.map((row) => row._id) },
  });
  const sessions = await SessionModel.find({
    userId: { $in: rows.map((row) => row._id) },
    revoked: false,
    expiresAt: { $gt: new Date() },
  }).limit(200);
  return {
    rows: rows.map((user) =>
      adminUserRecord(user, {
        accounts: accounts.filter((account) => account.userId.toString() === user._id.toString()),
        sessions: sessions.filter((session) => session.userId.toString() === user._id.toString()),
        employeeAccess: accessRecords.find(
          (access) => access.userId.toString() === user._id.toString(),
        ),
      }),
    ),
    page,
    pageSize,
    total,
  };
}

export async function getAdminUser(id: string) {
  const user = await UserModel.findById(id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  const [accounts, sessions, client, employeeAccess] = await Promise.all([
    AccountModel.find({ userId: user._id }).select("-tokenMetadata"),
    SessionModel.find({ userId: user._id }).sort({ lastUsedAt: -1 }).limit(30),
    ClientModel.findOne({ associatedUserId: user._id }),
    EmployeeAccessModel.findOne({ userId: user._id }),
  ]);
  return adminUserRecord(user, { accounts, sessions, client, employeeAccess });
}

export async function updateAdminUser(
  id: string,
  input: { role?: string; status?: string; confirmation?: string; revokeSessions?: boolean },
  currentAdminId: string,
  request: Request,
) {
  const user = await UserModel.findById(id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  const current = await UserModel.findById(currentAdminId);
  if (!current) throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  const nextRole = input.role ?? user.role;
  const nextStatus = input.status ?? user.status;
  const sensitive = nextRole !== user.role || nextStatus !== user.status;
  if (sensitive && input.confirmation !== user.email) {
    throw new ApiError(400, "BAD_REQUEST", "Type the user's email address to confirm.");
  }
  const selfChange = user._id.toString() === currentAdminId;
  if (selfChange && (nextRole !== "admin" || nextStatus !== "active")) {
    throw new ApiError(409, "CONFLICT", "You cannot remove your own active admin access.");
  }
  const activeAdmins = await UserModel.countDocuments({ role: "admin", status: "active" });
  const removesActiveAdmin =
    user.role === "admin" &&
    user.status === "active" &&
    (nextRole !== "admin" || nextStatus !== "active");
  if (removesActiveAdmin && activeAdmins <= 1) {
    throw new ApiError(409, "CONFLICT", "At least one active admin must remain.");
  }
  user.set({
    role: nextRole,
    status: nextStatus,
    permissionVersion: sensitive ? (user.permissionVersion ?? 0) + 1 : user.permissionVersion,
  });
  await user.save();
  if (nextRole !== "employee") {
    await EmployeeAccessModel.updateOne(
      { userId: user._id, active: true },
      { $set: { active: false, suspendedAt: new Date(), updatedBy: currentAdminId } },
    );
  }
  if (input.revokeSessions !== false && sensitive) {
    await SessionModel.updateMany(
      { userId: user._id, revoked: false },
      { $set: { revoked: true, revokedAt: new Date() } },
    );
  }
  await createNotification({
    type: nextStatus === "suspended" ? "user.suspended" : "user.role_changed",
    title: nextStatus === "suspended" ? "User suspended" : "User role changed",
    body: user.email,
    href: `/admin/users/${user._id}`,
    userId: currentAdminId,
    sensitive: true,
  });
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId: currentAdminId,
      action: "user.update",
      entityType: "User",
      entityId: user._id.toString(),
      metadata: {
        role: nextRole,
        status: nextStatus,
        sessionsRevoked: input.revokeSessions !== false,
      },
    }),
  );
  return getAdminUser(id);
}

export async function revokeUserSession(userId: string, sessionId?: string) {
  const filter: Record<string, unknown> = { userId, revoked: false };
  if (sessionId) filter._id = sessionId;
  await SessionModel.updateMany(filter, { $set: { revoked: true, revokedAt: new Date() } });
  return getAdminUser(userId);
}

// Employee access ----------------------------------------------------------

export function getEmployeePreset(preset: EmployeePreset) {
  return {
    preset,
    permissions: EMPLOYEE_PRESETS[preset],
  };
}

export async function listEmployeeAccess(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const accessFilter: Record<string, unknown> = {
    ...(options.status === "active" ? { active: true } : {}),
    ...(options.status === "suspended" ? { active: false } : {}),
  };
  const rows = await EmployeeAccessModel.find(accessFilter)
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(pageSize);
  const users = await UserModel.find({
    _id: { $in: rows.map((row) => row.userId) },
    ...searchOr(options.search, ["name", "email"]),
  });
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const filteredRows = rows.filter((row) => userById.has(row.userId.toString()));
  const total = options.search
    ? filteredRows.length
    : await EmployeeAccessModel.countDocuments(accessFilter);
  return {
    rows: filteredRows.map((row) => employeeAccessRecord(row, userById.get(row.userId.toString()))),
    page,
    pageSize,
    total,
  };
}

export async function getEmployeeAccess(id: string): Promise<EmployeeAccessRecord> {
  const doc = await EmployeeAccessModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Employee access not found.");
  const user = await UserModel.findById(doc.userId);
  return employeeAccessRecord(doc, user);
}

export async function createEmployeeAccess(
  input: EmployeeAccessInput,
  adminId: string,
  request: Request,
) {
  const user = await UserModel.findById(input.userId);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  if (user.role === "admin") {
    throw new ApiError(409, "CONFLICT", "Admin accounts are managed from user controls.");
  }
  const existing = await EmployeeAccessModel.findOne({ userId: user._id });
  if (existing) throw new ApiError(409, "CONFLICT", "Employee access already exists.");
  const doc = await EmployeeAccessModel.create({
    userId: user._id,
    department: input.department,
    permissions: normalizeEmployeePermissions(input.permissions),
    active: input.active,
    createdBy: adminId,
    updatedBy: adminId,
  });
  user.role = "employee";
  user.status = input.active ? "active" : user.status;
  user.permissionVersion = (user.permissionVersion ?? 0) + 1;
  await user.save();
  await revokeEmployeeSessions(user._id.toString());
  await auditEmployeeAccess(request, adminId, "employee_access.create", doc._id.toString(), {
    userId: user._id.toString(),
    active: doc.active,
  });
  return employeeAccessRecord(doc, user);
}

export async function updateEmployeeAccess(
  id: string,
  input: EmployeeAccessPatch,
  adminId: string,
  request: Request,
) {
  const doc = await EmployeeAccessModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Employee access not found.");
  const user = await UserModel.findById(doc.userId);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found.");
  if (user._id.toString() === adminId) {
    throw new ApiError(409, "CONFLICT", "You cannot edit your own employee permissions.");
  }
  doc.set({
    ...(input.department ? { department: input.department } : {}),
    ...(input.permissions ? { permissions: normalizeEmployeePermissions(input.permissions) } : {}),
    ...(input.active !== undefined
      ? { active: input.active, suspendedAt: input.active ? undefined : new Date() }
      : {}),
    updatedBy: adminId,
  });
  user.role = "employee";
  if (input.active === false) user.status = "suspended";
  if (input.active === true && user.status === "suspended") user.status = "active";
  user.permissionVersion = (user.permissionVersion ?? 0) + 1;
  await Promise.all([doc.save(), user.save()]);
  await revokeEmployeeSessions(user._id.toString());
  await auditEmployeeAccess(request, adminId, "employee_access.update", doc._id.toString(), {
    userId: user._id.toString(),
    active: doc.active,
  });
  return employeeAccessRecord(doc, user);
}

export async function removeEmployeeAccess(id: string, adminId: string, request: Request) {
  const doc = await EmployeeAccessModel.findById(id);
  if (!doc) return { ok: true };
  const user = await UserModel.findById(doc.userId);
  if (user) {
    user.role = "client";
    user.permissionVersion = (user.permissionVersion ?? 0) + 1;
    await user.save();
    await revokeEmployeeSessions(user._id.toString());
  }
  await doc.deleteOne();
  await auditEmployeeAccess(request, adminId, "employee_access.delete", id, {
    userId: doc.userId.toString(),
  });
  return { ok: true };
}

async function revokeEmployeeSessions(userId: string) {
  await SessionModel.updateMany(
    { userId, revoked: false },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
}

async function auditEmployeeAccess(
  request: Request,
  adminId: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>,
) {
  await createNotification({
    type: action,
    title: "Employee access changed",
    body: String(metadata.userId ?? entityId),
    href: "/admin/employees",
    userId: adminId,
    sensitive: true,
  });
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId: adminId,
      action,
      entityType: "EmployeeAccess",
      entityId,
      metadata,
    }),
  );
}

// Trusted brands -----------------------------------------------------------

function normalizedBrandName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

async function trustedBrandRecords(rows: TrustedBrandDocument[]) {
  const mediaIds = [
    ...new Set(rows.map((row) => row.logoMediaId?.toString()).filter(Boolean) as string[]),
  ];
  const mediaRows = mediaIds.length
    ? await MediaAssetModel.find({ _id: { $in: mediaIds }, mimeType: /^image\//i })
    : [];
  const mediaById = new Map(mediaRows.map((asset) => [asset._id.toString(), asset]));
  return rows.map((row) =>
    trustedBrandRecord(row, mediaById.get(row.logoMediaId?.toString() ?? "")),
  );
}

async function assertLogoMediaAsset(logoMediaId: string | undefined) {
  if (!logoMediaId) return;
  const media = await MediaAssetModel.findById(logoMediaId);
  if (!media) throw new ApiError(400, "BAD_REQUEST", "Selected logo media was not found.");
  if (!media.mimeType.startsWith("image/")) {
    throw new ApiError(400, "BAD_REQUEST", "Selected logo media must be an image.");
  }
}

export async function listTrustedBrands(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "altText"]),
    ...(options.status === "active" ? { active: true } : {}),
    ...(options.status === "inactive" ? { active: false } : {}),
  };
  const [rows, total] = await Promise.all([
    TrustedBrandModel.find(filter)
      .sort({ displayOrder: 1, updatedAt: -1 })
      .skip(skip)
      .limit(pageSize),
    TrustedBrandModel.countDocuments(filter),
  ]);
  return { rows: await trustedBrandRecords(rows), page, pageSize, total };
}

export async function listPublicTrustedBrands() {
  try {
    const rows = await TrustedBrandModel.find({ active: true })
      .sort({ displayOrder: 1, name: 1 })
      .limit(40);
    return await trustedBrandRecords(rows);
  } catch {
    return [];
  }
}

export async function getTrustedBrand(id: string) {
  const doc = await TrustedBrandModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Trusted brand not found.");
  return (await trustedBrandRecords([doc]))[0];
}

export async function createTrustedBrand(input: TrustedBrandInput, userId: string) {
  await assertLogoMediaAsset(input.logoMediaId);
  const doc = await TrustedBrandModel.create({
    ...input,
    nameNormalized: normalizedBrandName(input.name),
    createdBy: userId,
    updatedBy: userId,
  });
  return (await trustedBrandRecords([doc]))[0];
}

export async function updateTrustedBrand(id: string, input: TrustedBrandPatch, userId: string) {
  const existing = await TrustedBrandModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Trusted brand not found.");
  const nextLogoMediaId =
    "logoMediaId" in input ? input.logoMediaId : existing.logoMediaId?.toString();
  const nextLogoUrl = "logoUrl" in input ? input.logoUrl : existing.logoUrl;
  if (!nextLogoMediaId && !nextLogoUrl) {
    throw new ApiError(400, "BAD_REQUEST", "Logo is required.");
  }
  await assertLogoMediaAsset(nextLogoMediaId);
  const patch = {
    ...input,
    ...(input.name ? { nameNormalized: normalizedBrandName(input.name) } : {}),
    updatedBy: userId,
  };
  existing.set(patch);
  await existing.save();
  return (await trustedBrandRecords([existing]))[0];
}

export async function deleteTrustedBrand(id: string) {
  await TrustedBrandModel.findByIdAndDelete(id);
  return { ok: true };
}

export async function bulkTrustedBrands(input: {
  ids: string[];
  active?: boolean;
  delete?: boolean;
}) {
  if (input.delete) {
    await TrustedBrandModel.deleteMany({ _id: { $in: input.ids } });
    return { ok: true };
  }
  if (input.active !== undefined) {
    await TrustedBrandModel.updateMany(
      { _id: { $in: input.ids } },
      { $set: { active: input.active } },
    );
  }
  return { ok: true };
}

// Payments and invoices ----------------------------------------------------

function validatePaymentInput(input: Partial<PaymentInput>, existing?: PaymentDocument) {
  const amount = input.amount ?? existing?.amount ?? 0;
  const refunded = input.refundedAmount ?? existing?.refundedAmount ?? 0;
  const status = input.status ?? existing?.status ?? "pending";
  if (amount <= 0)
    throw new ApiError(400, "BAD_REQUEST", "Payment amount must be greater than zero.");
  if (refunded > amount)
    throw new ApiError(400, "BAD_REQUEST", "Refund cannot exceed payment amount.");
  if (status === "paid" && !input.paidAt && !existing?.paidAt)
    input.paidAt = new Date().toISOString();
  if (status === "failed" && !input.failedAt && !existing?.failedAt)
    input.failedAt = new Date().toISOString();
}

export async function listPayments(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["provider", "providerTransactionId", "notes", "currency"]),
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total] = await Promise.all([
    PaymentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    PaymentModel.countDocuments(filter),
  ]);
  return { rows: rows.map(paymentRecord), page, pageSize, total };
}

export async function getPayment(id: string) {
  const doc = await PaymentModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Payment not found.");
  return paymentRecord(doc);
}

export async function createPayment(input: PaymentInput, userId: string, request: Request) {
  validatePaymentInput(input);
  const doc = await PaymentModel.create({
    ...optionalDatePatch(input, ["paidAt", "failedAt", "dueDate"]),
    clientId: objectId(input.clientId),
    projectId: objectId(input.projectId),
    invoiceId: objectId(input.invoiceId),
    receiptMediaId: objectId(input.receiptMediaId),
    recordedBy: userId,
    updatedBy: userId,
  });
  if (doc.invoiceId) await syncInvoicePayments(doc.invoiceId.toString());
  await createNotification({
    type: doc.status === "failed" ? "payment.failed" : "payment.recorded",
    title: doc.status === "failed" ? "Payment failed" : "Payment recorded",
    body: `${doc.currency} ${doc.amount.toFixed(2)}`,
    href: `/admin/payments/${doc._id}`,
    userId,
  });
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "payment.create",
      entityType: "Payment",
      entityId: doc._id.toString(),
      metadata: { amount: doc.amount, currency: doc.currency, status: doc.status },
    }),
  );
  return paymentRecord(doc);
}

export async function updatePayment(
  id: string,
  input: Partial<PaymentInput>,
  userId: string,
  request: Request,
) {
  const existing = await PaymentModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Payment not found.");
  validatePaymentInput(input, existing);
  const patch = {
    ...optionalDatePatch(input, ["paidAt", "failedAt", "dueDate"]),
    ...(input.clientId !== undefined ? { clientId: objectId(input.clientId) } : {}),
    ...(input.projectId !== undefined ? { projectId: objectId(input.projectId) } : {}),
    ...(input.invoiceId !== undefined ? { invoiceId: objectId(input.invoiceId) } : {}),
    ...(input.receiptMediaId !== undefined
      ? { receiptMediaId: objectId(input.receiptMediaId) }
      : {}),
    updatedBy: userId,
  };
  const doc = await PaymentModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Payment not found.");
  await Promise.all(
    [existing.invoiceId?.toString(), doc.invoiceId?.toString()]
      .filter((value): value is string => Boolean(value))
      .map(syncInvoicePayments),
  );
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "payment.update",
      entityType: "Payment",
      entityId: doc._id.toString(),
      metadata: { status: doc.status },
    }),
  );
  return paymentRecord(doc);
}

function calculateInvoiceTotals(input: InvoiceInput, paid = 0) {
  const lineItems = input.lineItems.map((item) => {
    const amount = roundMoney(item.quantity * item.unitPrice);
    return { ...item, taxRate: item.taxRate ?? 0, amount };
  });
  const subtotal = roundMoney(lineItems.reduce((sum, item) => sum + item.amount, 0));
  const taxTotal = roundMoney(
    lineItems.reduce((sum, item) => sum + item.amount * ((item.taxRate ?? 0) / 100), 0),
  );
  const discountValue = input.discountValue ?? 0;
  const discountType = input.discountType || undefined;
  const beforeDiscount = subtotal + taxTotal;
  const discountTotal = roundMoney(
    discountType === "percentage"
      ? Math.min(beforeDiscount, beforeDiscount * (discountValue / 100))
      : discountType === "fixed"
        ? Math.min(beforeDiscount, discountValue)
        : 0,
  );
  const total = roundMoney(Math.max(0, beforeDiscount - discountTotal));
  const amountPaid = roundMoney(Math.min(total, paid));
  const amountDue = roundMoney(Math.max(0, total - amountPaid));
  return {
    lineItems,
    subtotal,
    taxTotal,
    discountType,
    discountValue,
    discountTotal,
    total,
    amountPaid,
    amountDue,
  };
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function nextInvoiceNumber() {
  const now = new Date();
  const prefix = `GA-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  for (let i = 0; i < 5; i += 1) {
    const count = await InvoiceModel.countDocuments({ invoiceNumber: new RegExp(`^${prefix}`) });
    const number = `${prefix}-${String(count + i + 1).padStart(4, "0")}`;
    const exists = await InvoiceModel.exists({ invoiceNumber: number });
    if (!exists) return number;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

function invoiceStatusFromAmounts(invoice: {
  status: string;
  dueDate: Date;
  amountPaid: number;
  amountDue: number;
}) {
  if (invoice.status === "cancelled" || invoice.status === "draft") return invoice.status;
  if (invoice.amountDue <= 0) return "paid";
  if (invoice.amountPaid > 0) return "partially-paid";
  if (invoice.dueDate < new Date()) return "overdue";
  return invoice.status;
}

async function syncInvoicePayments(invoiceId: string) {
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) return;
  const payments = await PaymentModel.find({
    invoiceId,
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
  invoice.status = invoiceStatusFromAmounts(invoice) as InvoiceDocument["status"];
  if (invoice.status === "paid" && !invoice.paidAt) invoice.paidAt = new Date();
  await invoice.save();
}

export async function listInvoices(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, [
      "invoiceNumber",
      "billingDetails.billingName",
      "billingDetails.billingEmail",
    ]),
    ...(options.status ? { status: options.status } : {}),
  };
  await markOverdueInvoices();
  const [rows, total] = await Promise.all([
    InvoiceModel.find(filter).sort({ issueDate: -1 }).skip(skip).limit(pageSize),
    InvoiceModel.countDocuments(filter),
  ]);
  return { rows: rows.map(invoiceRecord), page, pageSize, total };
}

export async function getInvoice(id: string) {
  await syncInvoicePayments(id);
  const doc = await InvoiceModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
  return invoiceRecord(doc);
}

export async function createInvoice(input: InvoiceInput, userId: string, request: Request) {
  validateInvoiceDates(input.issueDate, input.dueDate);
  const totals = calculateInvoiceTotals(input);
  const invoiceNumber = input.invoiceNumber ?? (await nextInvoiceNumber());
  const doc = await InvoiceModel.create({
    ...input,
    ...totals,
    invoiceNumber,
    projectId: objectId(input.projectId),
    issueDate: dateValue(input.issueDate),
    dueDate: dateValue(input.dueDate),
    billingDetails: cleanupBillingDetails(input.billingDetails),
    createdBy: userId,
    updatedBy: userId,
  });
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "invoice.create",
      entityType: "Invoice",
      entityId: doc._id.toString(),
      metadata: { invoiceNumber: doc.invoiceNumber, total: doc.total },
    }),
  );
  return invoiceRecord(doc);
}

export async function updateInvoice(
  id: string,
  input: Partial<InvoiceInput>,
  userId: string,
  request: Request,
) {
  const existing = await InvoiceModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
  if (existing.status !== "draft" && input.lineItems) {
    throw new ApiError(409, "CONFLICT", "Only draft invoices can change line items.");
  }
  const merged = invoiceInputFromExisting(existing, input);
  validateInvoiceDates(merged.issueDate, merged.dueDate);
  const totals = calculateInvoiceTotals(merged, existing.amountPaid);
  const patch = {
    ...merged,
    ...totals,
    projectId: objectId(merged.projectId),
    issueDate: dateValue(merged.issueDate),
    dueDate: dateValue(merged.dueDate),
    billingDetails: cleanupBillingDetails(merged.billingDetails),
    status:
      input.status === "sent" && !existing.sentAt
        ? "sent"
        : (input.status ?? invoiceStatusFromAmounts({ ...existing.toObject(), ...totals })),
    sentAt: input.status === "sent" && !existing.sentAt ? new Date() : existing.sentAt,
    updatedBy: userId,
  };
  const doc = await InvoiceModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Invoice not found.");
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "invoice.update",
      entityType: "Invoice",
      entityId: doc._id.toString(),
      metadata: { status: doc.status, total: doc.total },
    }),
  );
  return invoiceRecord(doc);
}

function invoiceInputFromExisting(
  existing: InvoiceDocument,
  input: Partial<InvoiceInput>,
): InvoiceInput {
  return {
    invoiceNumber: input.invoiceNumber ?? existing.invoiceNumber,
    clientId: input.clientId ?? existing.clientId.toString(),
    projectId: input.projectId ?? existing.projectId?.toString(),
    lineItems:
      input.lineItems ??
      existing.lineItems.map((item) => ({
        id: item._id?.toString(),
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate ?? 0,
      })),
    discountType: input.discountType ?? existing.discountType ?? undefined,
    discountValue: input.discountValue ?? existing.discountValue ?? undefined,
    currency: input.currency ?? existing.currency,
    status: input.status ?? existing.status,
    issueDate: input.issueDate ?? existing.issueDate.toISOString().slice(0, 10),
    dueDate: input.dueDate ?? existing.dueDate.toISOString().slice(0, 10),
    billingDetails: input.billingDetails ?? {
      billingName: existing.billingDetails.billingName,
      billingEmail: existing.billingDetails.billingEmail ?? undefined,
      company: existing.billingDetails.company ?? undefined,
      address: existing.billingDetails.address ?? undefined,
      taxId: existing.billingDetails.taxId ?? undefined,
      country: existing.billingDetails.country ?? undefined,
    },
    notes: input.notes ?? existing.notes ?? undefined,
    terms: input.terms ?? existing.terms ?? undefined,
    internalNotes: input.internalNotes ?? existing.internalNotes ?? undefined,
  };
}

function validateInvoiceDates(issueDate: string, dueDate: string) {
  const issue = dateValue(issueDate);
  const due = dateValue(dueDate);
  if (!issue || !due || due < issue) {
    throw new ApiError(400, "BAD_REQUEST", "Invoice due date must be on or after the issue date.");
  }
}

function cleanupBillingDetails(details: InvoiceInput["billingDetails"]) {
  return {
    ...details,
    billingEmail: cleanString(details.billingEmail),
    company: cleanString(details.company),
    address: cleanString(details.address),
    taxId: cleanString(details.taxId),
    country: cleanString(details.country),
  };
}

async function markOverdueInvoices() {
  await InvoiceModel.updateMany(
    {
      status: { $in: ["sent", "viewed"] },
      dueDate: { $lt: new Date() },
      amountDue: { $gt: 0 },
    },
    { $set: { status: "overdue" } },
  );
}

export function printableInvoiceHtml(invoice: Awaited<ReturnType<typeof getInvoice>>) {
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

// Maintenance plans --------------------------------------------------------

export async function listMaintenancePlans(options: Phase2DListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "description", "includedServices"]),
    ...(options.status ? { status: options.status } : {}),
  };
  await markExpiredMaintenancePlans();
  const [rows, total] = await Promise.all([
    MaintenancePlanModel.find(filter)
      .sort({ renewalDate: 1, updatedAt: -1 })
      .skip(skip)
      .limit(pageSize),
    MaintenancePlanModel.countDocuments(filter),
  ]);
  return { rows: rows.map(maintenancePlanRecord), page, pageSize, total };
}

export async function getMaintenancePlan(id: string) {
  const doc = await MaintenancePlanModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  return maintenancePlanRecord(doc);
}

function normalizeMaintenanceInput(input: Partial<MaintenanceInput>, userId: string) {
  return {
    ...input,
    projectId: objectId(input.projectId),
    startDate: dateValue(input.startDate),
    renewalDate: dateValue(input.renewalDate),
    endDate: dateValue(input.endDate),
    includedServices: normalizeTags(input.includedServices ?? []),
    updatedBy: userId,
  };
}

function validateMaintenanceDates(input: Partial<MaintenanceInput>) {
  const start = dateValue(input.startDate);
  const renewal = dateValue(input.renewalDate);
  const end = dateValue(input.endDate);
  if (start && renewal && renewal <= start) {
    throw new ApiError(400, "BAD_REQUEST", "Renewal date must be after the start date.");
  }
  if (start && end && end <= start) {
    throw new ApiError(400, "BAD_REQUEST", "End date must be after the start date.");
  }
}

export async function createMaintenancePlan(
  input: MaintenanceInput,
  userId: string,
  request: Request,
) {
  validateMaintenanceDates(input);
  const doc = await MaintenancePlanModel.create({
    ...normalizeMaintenanceInput(input, userId),
    createdBy: userId,
  });
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "maintenance_plan.create",
      entityType: "MaintenancePlan",
      entityId: doc._id.toString(),
    }),
  );
  return maintenancePlanRecord(doc);
}

export async function updateMaintenancePlan(
  id: string,
  input: Partial<MaintenanceInput>,
  userId: string,
  request: Request,
) {
  const existing = await MaintenancePlanModel.findById(id);
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  validateMaintenanceDates({
    startDate: input.startDate ?? existing.startDate.toISOString().slice(0, 10),
    renewalDate: input.renewalDate ?? existing.renewalDate?.toISOString(),
    endDate: input.endDate ?? existing.endDate?.toISOString(),
  });
  const doc = await MaintenancePlanModel.findByIdAndUpdate(
    id,
    normalizeMaintenanceInput(input, userId),
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Maintenance plan not found.");
  await import("@/server/services/audit.service").then(({ writeAuditLog }) =>
    writeAuditLog(request, {
      userId,
      action: "maintenance_plan.update",
      entityType: "MaintenancePlan",
      entityId: doc._id.toString(),
      metadata: { status: doc.status },
    }),
  );
  return maintenancePlanRecord(doc);
}

async function markExpiredMaintenancePlans() {
  await MaintenancePlanModel.updateMany(
    {
      status: { $in: ["active", "paused"] },
      endDate: { $lt: new Date() },
    },
    { $set: { status: "expired" } },
  );
}

export async function getMaintenanceDashboardStats() {
  const now = new Date();
  const in7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const in30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const [active, due7, due30, expired] = await Promise.all([
    MaintenancePlanModel.countDocuments({ status: "active" }),
    MaintenancePlanModel.countDocuments({
      status: "active",
      renewalDate: { $gte: now, $lte: in7 },
    }),
    MaintenancePlanModel.countDocuments({
      status: "active",
      renewalDate: { $gte: now, $lte: in30 },
    }),
    MaintenancePlanModel.countDocuments({ status: "expired" }),
  ]);
  return { active, renewalsDue7: due7, renewalsDue30: due30, expired };
}

// Analytics ----------------------------------------------------------------

function resolveRange(options: Phase2DListOptions) {
  const now = new Date();
  let from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
  let label = "Last 30 days";
  if (options.range === "7d") {
    from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    label = "Last 7 days";
  } else if (options.range === "90d") {
    from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90);
    label = "Last 90 days";
  } else if (options.range === "year") {
    from = new Date(now.getFullYear(), 0, 1);
    label = "This year";
  } else if (options.from && options.to) {
    from = new Date(options.from);
    now.setTime(new Date(options.to).getTime());
    label = "Custom range";
  }
  return { from, to: now, label };
}

async function groupCount(
  model: mongoose.Model<unknown>,
  match: Record<string, unknown>,
  field: string,
) {
  return model.aggregate<{ _id: string; count: number }>([
    { $match: match },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
}

export async function getAnalyticsSummary(
  options: Phase2DListOptions = {},
): Promise<AnalyticsSummaryRecord> {
  const { from, to, label } = resolveRange(options);
  const createdRange = { createdAt: { $gte: from, $lte: to } };
  const [
    leadsCreated,
    leadsByStatus,
    leadsBySource,
    contactSubmissions,
    quoteRequests,
    acceptedQuotes,
    projectsByStatus,
    completedProjects,
    avgProgress,
    upcomingDeadlines,
    paidRevenue,
    pendingInvoices,
    overdueInvoices,
    refundTotals,
    revenueByMonth,
    revenueByClient,
    publishedPosts,
    draftPosts,
    publishedTestimonials,
    activeTeamMembers,
    mediaAssetCount,
    activeClients,
    newUsers,
    suspendedUsers,
    newsletterSubscribers,
    activePlans,
  ] = await Promise.all([
    LeadModel.countDocuments(createdRange),
    groupCount(LeadModel as unknown as mongoose.Model<unknown>, createdRange, "status"),
    groupCount(LeadModel as unknown as mongoose.Model<unknown>, createdRange, "source"),
    ContactSubmissionModel.countDocuments(createdRange),
    QuoteRequestModel.countDocuments(createdRange),
    QuoteRequestModel.countDocuments({ ...createdRange, status: "accepted" }),
    groupCount(ProjectModel as unknown as mongoose.Model<unknown>, {}, "status"),
    ProjectModel.countDocuments({ status: "delivered" }),
    ProjectModel.aggregate<{ avg: number }>([
      { $group: { _id: null, avg: { $avg: "$progress" } } },
    ]),
    ProjectModel.countDocuments({
      expectedDeliveryDate: { $gte: from, $lte: to },
      status: { $ne: "delivered" },
    }),
    PaymentModel.aggregate<{ total: number }>([
      {
        $match: {
          status: { $in: ["paid", "partially-refunded", "refunded"] },
          paidAt: { $gte: from, $lte: to },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] } },
        },
      },
    ]),
    InvoiceModel.countDocuments({ status: { $in: ["sent", "viewed", "partially-paid"] } }),
    InvoiceModel.countDocuments({ status: "overdue" }),
    PaymentModel.aggregate<{ total: number }>([
      { $match: { createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$refundedAmount", 0] } } } },
    ]),
    PaymentModel.aggregate<{ _id: { y: number; m: number }; paid: number; recorded: number }>([
      { $match: { createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
          paid: {
            $sum: {
              $cond: [
                { $in: ["$status", ["paid", "partially-refunded", "refunded"]] },
                { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] },
                0,
              ],
            },
          },
          recorded: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.y": 1, "_id.m": 1 } },
    ]),
    PaymentModel.aggregate<{ _id: string; value: number }>([
      {
        $match: {
          status: { $in: ["paid", "partially-refunded", "refunded"] },
          paidAt: { $gte: from, $lte: to },
        },
      },
      {
        $group: {
          _id: "$clientId",
          value: { $sum: { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] } },
        },
      },
      { $sort: { value: -1 } },
      { $limit: 8 },
    ]),
    BlogPostModel.countDocuments({ status: "published" }),
    BlogPostModel.countDocuments({ status: { $in: ["draft", "review", "scheduled"] } }),
    TestimonialModel.countDocuments({ published: true }),
    TeamMemberModel.countDocuments({ active: true }),
    MediaAssetModel.countDocuments({}),
    ClientModel.countDocuments({ status: "active" }),
    UserModel.countDocuments(createdRange),
    UserModel.countDocuments({ status: "suspended" }),
    NewsletterSubscriberModel.countDocuments({ status: "active" }),
    MaintenancePlanModel.countDocuments({ status: "active" }),
  ]);

  return {
    range: { from: from.toISOString(), to: to.toISOString(), label },
    sales: {
      leadsCreated,
      contactSubmissions,
      quoteRequests,
      acceptedQuotes,
      leadToClientConversionRate: leadsCreated
        ? roundMoney(
            ((await LeadModel.countDocuments({ ...createdRange, status: "converted" })) /
              leadsCreated) *
              100,
          )
        : 0,
    },
    projects: {
      completedProjects,
      averageDeliveryProgress: Math.round(avgProgress[0]?.avg ?? 0),
      upcomingDeadlines,
    },
    finance: {
      recordedRevenue: roundMoney(revenueByMonth.reduce((sum, row) => sum + row.recorded, 0)),
      paidAmount: roundMoney(paidRevenue[0]?.total ?? 0),
      pendingInvoices,
      overdueInvoices,
      refundTotals: roundMoney(refundTotals[0]?.total ?? 0),
    },
    content: {
      publishedPosts,
      draftReviewScheduledPosts: draftPosts,
      publishedTestimonials,
      activeTeamMembers,
      mediaAssetCount,
    },
    customers: {
      activeClients,
      newUsers,
      suspendedUsers,
      newsletterSubscribers,
      maintenancePlans: activePlans,
    },
    series: {
      revenueByMonth: revenueByMonth.map((row) => ({
        month: `${row._id.y}-${String(row._id.m).padStart(2, "0")}`,
        paid: roundMoney(row.paid),
        recorded: roundMoney(row.recorded),
      })),
      leadsByStatus: leadsByStatus.map((row) => ({ name: row._id || "unknown", value: row.count })),
      leadsBySource: leadsBySource.map((row) => ({ name: row._id || "unknown", value: row.count })),
      projectsByStatus: projectsByStatus.map((row) => ({
        name: row._id || "unknown",
        value: row.count,
      })),
      revenueByClient: await labelRevenueClients(revenueByClient),
    },
  };
}

async function labelRevenueClients(rows: { _id: string; value: number }[]) {
  const clients = await ClientModel.find({
    _id: { $in: rows.map((row) => row._id).filter(Boolean) },
  });
  const names = new Map(
    clients.map((client) => [client._id.toString(), client.company || client.name]),
  );
  return rows.map((row) => ({
    name: names.get(String(row._id)) ?? "Unlinked",
    value: roundMoney(row.value),
  }));
}

// Settings -----------------------------------------------------------------

export async function getSeoSettings() {
  const doc =
    (await SeoSettingsModel.findOne({ key: "global" })) ??
    (await SeoSettingsModel.create({
      key: "global",
      defaultTitle: "Growavro",
      defaultDescription: "Growavro digital services.",
      defaultOgImage: "/images/growavro-og-cover.png",
      siteName: "Growavro",
      titleTemplate: "%s - Growavro",
      indexing: {
        indexingEnabled: true,
        sitemapEnabled: true,
        blogIndexing: true,
        projectIndexing: true,
        serviceIndexing: true,
      },
    }));
  return seoSettingsRecord(doc);
}

export async function updateSeoSettings(input: SeoSettingsInput, userId: string) {
  rejectSecretKeys(input);
  if (
    input.indexing?.indexingEnabled === false &&
    input.indexing?.confirmation !== "DISABLE INDEXING"
  ) {
    throw new ApiError(400, "BAD_REQUEST", "Type DISABLE INDEXING to disable global indexing.");
  }
  const doc = await SeoSettingsModel.findOneAndUpdate(
    { key: "global" },
    { ...input, key: "global", updatedBy: userId },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  return seoSettingsRecord(doc);
}

export async function getWebsiteSettings() {
  const doc =
    (await WebsiteSettingsModel.findOne({ key: "global" })) ??
    (await WebsiteSettingsModel.create(defaultWebsiteSettings()));
  return websiteSettingsRecord(doc);
}

export async function updateWebsiteSettings(input: WebsiteSettingsInput, userId: string) {
  rejectSecretKeys(input);
  const branding = {
    ...input.branding,
    officialLogo:
      typeof input.branding.officialLogo === "string" && input.branding.officialLogo
        ? input.branding.officialLogo
        : "/Growavro-Logo.png",
  };
  const authentication = normalizeAuthenticationProviderSettings(input.authentication);
  const doc = await WebsiteSettingsModel.findOneAndUpdate(
    { key: "global" },
    { ...input, branding, authentication, key: "global", updatedBy: userId },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  return websiteSettingsRecord(doc);
}

function defaultWebsiteSettings() {
  return {
    key: "global",
    general: {
      siteName: "Growavro",
      tagline: "Digital product design, development and growth.",
      defaultLanguage: "en",
    },
    branding: { officialLogo: "/Growavro-Logo.png", brandName: "Growavro" },
    socialProfiles: {},
    forms: {
      contactFormEnabled: true,
      quoteFormEnabled: true,
      newsletterEnabled: true,
      defaultResponseMessage: "Thanks. The Growavro team will get back to you soon.",
    },
    footer: { newsletterVisibility: true },
    featureFlags: {
      blogEnabled: true,
      testimonialsEnabled: true,
      teamEnabled: true,
      projectsEnabled: true,
      newsletterEnabled: true,
      maintenanceMode: false,
    },
    authentication: {
      localLoginEnabled: true,
      googleOAuthEnabled: true,
      linkedinOAuthEnabled: true,
    },
    maintenanceMode: {
      enabled: false,
      publicMessage: "Growavro is temporarily under maintenance.",
      adminBypass: true,
    },
  };
}

// Notifications and storage ------------------------------------------------

export async function listAdminNotifications(
  session: AuthSessionContext,
  options: Phase2DListOptions = {},
) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    $and: [
      adminNotificationVisibilityFilter(session),
      {
        ...(options.status === "unread" ? { readAt: undefined } : {}),
        ...(options.status === "read" ? { readAt: { $ne: undefined } } : {}),
      },
    ],
  };
  const unreadFilter = {
    $and: [adminNotificationVisibilityFilter(session), { readAt: undefined }],
  };
  const [rows, total, unread] = await Promise.all([
    AdminNotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    AdminNotificationModel.countDocuments(filter),
    AdminNotificationModel.countDocuments(unreadFilter),
  ]);
  return { rows: rows.map(adminNotificationRecord), page, pageSize, total, unread };
}

export async function markNotificationRead(session: AuthSessionContext, id: string) {
  const doc = await AdminNotificationModel.findOneAndUpdate(
    { $and: [adminNotificationVisibilityFilter(session), { _id: id }] },
    { readAt: new Date() },
    { returnDocument: "after" },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Notification not found.");
  return adminNotificationRecord(doc);
}

export async function markAllNotificationsRead(session: AuthSessionContext) {
  await AdminNotificationModel.updateMany(
    { $and: [adminNotificationVisibilityFilter(session), { readAt: undefined }] },
    { $set: { readAt: new Date() } },
  );
  return { ok: true };
}

export async function deleteNotification(session: AuthSessionContext, id: string) {
  await AdminNotificationModel.findOneAndDelete({
    $and: [adminNotificationVisibilityFilter(session), { _id: id }],
  });
}

export function storageHealth() {
  return getMediaStorageHealth();
}
