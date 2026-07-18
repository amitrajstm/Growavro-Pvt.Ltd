import { z } from "zod";
import { BILLING_CYCLES, MAINTENANCE_PLAN_STATUSES } from "@/server/models/MaintenancePlan";
import { NEWSLETTER_CAMPAIGN_STATUSES } from "@/server/models/NewsletterCampaign";
import {
  NEWSLETTER_SUBSCRIBER_SOURCES,
  NEWSLETTER_SUBSCRIBER_STATUSES,
} from "@/server/models/NewsletterSubscriber";
import { INVOICE_STATUSES } from "@/server/models/Invoice";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/server/models/Payment";
import { AUTH_PROVIDERS, USER_ROLES, USER_STATUSES } from "@/server/models/User";
import {
  EMPLOYEE_DEPARTMENTS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
} from "@/lib/employee-permissions";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record id.");
const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency.");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));
const optionalObjectId = z
  .union([objectId, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : undefined));
const optionalDate = z
  .union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : undefined));

const tags = z.array(z.string().trim().min(1).max(60)).max(50).default([]);

export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().email().max(320),
  name: optionalText(160),
  source: z.enum(NEWSLETTER_SUBSCRIBER_SOURCES).default("footer"),
  consentAccepted: z.coerce.boolean().default(false),
  consentSource: optionalText(120),
  honeypot: z.string().max(0).optional().or(z.literal("")),
});

export const subscriberInputSchema = z.object({
  email: z.string().trim().email().max(320),
  name: optionalText(160),
  status: z.enum(NEWSLETTER_SUBSCRIBER_STATUSES).default("active"),
  source: z.enum(NEWSLETTER_SUBSCRIBER_SOURCES).default("admin"),
  tags,
  verified: z.coerce.boolean().default(true),
  consentAccepted: z.coerce.boolean().default(true),
});

export const subscriberPatchSchema = subscriberInputSchema.partial();

export const subscriberBulkSchema = z.object({
  ids: z.array(objectId).min(1),
  tag: optionalText(60),
  status: z.enum(NEWSLETTER_SUBSCRIBER_STATUSES).optional(),
  delete: z.boolean().optional(),
});

const emailBlockSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: z.enum(["paragraph", "heading", "button", "divider"]),
  text: optionalText(1200),
  url: optionalText(500),
});

export const campaignInputSchema = z.object({
  name: z.string().trim().min(1).max(180),
  subject: z.string().trim().min(1).max(180),
  previewText: optionalText(220),
  content: z.array(emailBlockSchema).max(50).default([]),
  status: z.enum(NEWSLETTER_CAMPAIGN_STATUSES).default("draft"),
  audience: z
    .object({
      statuses: z.array(z.enum(NEWSLETTER_SUBSCRIBER_STATUSES)).default(["active"]),
      tags,
      sources: z.array(z.enum(NEWSLETTER_SUBSCRIBER_SOURCES)).default([]),
    })
    .default({ statuses: ["active"], tags: [], sources: [] }),
  senderName: z.string().trim().min(1).max(120),
  senderEmail: z.string().trim().email().max(320),
  replyTo: z.string().trim().email().max(320).optional().or(z.literal("")),
  scheduledAt: optionalDate,
});

export const campaignPatchSchema = campaignInputSchema.partial();

export const campaignActionSchema = z.object({
  action: z.enum(["duplicate", "schedule", "cancel", "send-test", "archive"]),
  scheduledAt: optionalDate,
  testEmail: z.string().trim().email().optional(),
});

export const userListSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  provider: z.enum(AUTH_PROVIDERS).optional(),
  verified: z.coerce.boolean().optional(),
});

export const userPatchSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  confirmation: z.string().trim().min(1).max(160).optional(),
  revokeSessions: z.coerce.boolean().default(true),
});

const employeePermissionSchema = z.object({
  module: z.enum(PERMISSION_MODULES),
  actions: z.array(z.enum(PERMISSION_ACTIONS)).default([]),
});

export const employeeAccessInputSchema = z.object({
  userId: objectId,
  department: z.enum(EMPLOYEE_DEPARTMENTS).default("other"),
  permissions: z.array(employeePermissionSchema).default([]),
  active: z.coerce.boolean().default(true),
});

export const employeeAccessPatchSchema = employeeAccessInputSchema.partial();

const optionalUrl = z
  .string()
  .trim()
  .url()
  .max(1000)
  .optional()
  .or(z.literal(""))
  .transform((value) => (value ? value : undefined));

function hasControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127;
  });
}

function safeLegacyLogoUrl(value: string) {
  if (value.startsWith("/") && !value.startsWith("//") && !hasControlCharacter(value)) {
    return true;
  }
  if (/^data:image\/(?:png|jpe?g|webp|svg\+xml);/i.test(value)) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(value).toLowerCase();
    } catch {
      return false;
    }
    return ![
      "<script",
      "javascript:",
      "onload=",
      "onerror=",
      "onclick=",
      "<foreignobject",
      "<iframe",
      "<object",
      "<embed",
    ].some((marker) => decoded.includes(marker));
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const optionalLogoUrl = z
  .union([z.string().trim().max(2000), z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => !value || safeLegacyLogoUrl(value), {
    message: "Enter a valid logo URL.",
  });

const trustedBrandBaseSchema = z.object({
  name: z.string().trim().min(1).max(180),
  logoMediaId: optionalObjectId,
  logoUrl: optionalLogoUrl,
  websiteUrl: optionalUrl,
  altText: z.string().trim().min(1).max(220),
  active: z.coerce.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
  openInNewTab: z.coerce.boolean().default(true),
});

export const trustedBrandInputSchema = trustedBrandBaseSchema.refine(
  (input) => Boolean(input.logoMediaId || input.logoUrl),
  {
    message: "Logo is required.",
    path: ["logoUrl"],
  },
);

export const trustedBrandPatchSchema = trustedBrandBaseSchema.partial();

export const paymentInputSchema = z.object({
  clientId: optionalObjectId,
  projectId: optionalObjectId,
  invoiceId: optionalObjectId,
  amount: z.coerce.number().positive(),
  currency,
  method: z.enum(PAYMENT_METHODS),
  provider: optionalText(80),
  providerTransactionId: optionalText(180),
  status: z.enum(PAYMENT_STATUSES).default("pending"),
  paidAt: optionalDate,
  failedAt: optionalDate,
  refundedAmount: z.coerce.number().min(0).default(0),
  dueDate: optionalDate,
  notes: optionalText(2000),
  receiptMediaId: optionalObjectId,
});

export const paymentPatchSchema = paymentInputSchema.partial();

const invoiceLineItemSchema = z.object({
  id: z.string().optional(),
  description: z.string().trim().min(1).max(240),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().min(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
});

export const invoiceInputSchema = z.object({
  invoiceNumber: optionalText(40),
  clientId: objectId,
  projectId: optionalObjectId,
  lineItems: z.array(invoiceLineItemSchema).min(1).max(100),
  discountType: z.enum(["fixed", "percentage"]).optional().or(z.literal("")),
  discountValue: z.coerce.number().min(0).optional(),
  currency,
  status: z.enum(INVOICE_STATUSES).default("draft"),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  billingDetails: z.object({
    billingName: z.string().trim().min(1).max(180),
    billingEmail: z.string().trim().email().max(320).optional().or(z.literal("")),
    company: optionalText(180),
    address: optionalText(500),
    taxId: optionalText(120),
    country: optionalText(120),
  }),
  notes: optionalText(2000),
  terms: optionalText(3000),
  internalNotes: optionalText(3000),
});

export const invoicePatchSchema = invoiceInputSchema.partial();

export const maintenancePlanInputSchema = z.object({
  name: z.string().trim().min(1).max(180),
  clientId: objectId,
  projectId: optionalObjectId,
  description: z.string().trim().min(1).max(2000),
  includedServices: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  billingCycle: z.enum(BILLING_CYCLES).default("monthly"),
  amount: z.coerce.number().min(0),
  currency,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  renewalDate: optionalDate,
  endDate: optionalDate,
  status: z.enum(MAINTENANCE_PLAN_STATUSES).default("draft"),
  supportHours: optionalText(180),
  responseSla: optionalText(180),
  internalNotes: optionalText(3000),
  clientNotes: optionalText(3000),
});

export const maintenancePlanPatchSchema = maintenancePlanInputSchema.partial();

const safeSettingsObject = z.record(z.unknown()).default({});

const authenticationSettingsSchema = z
  .object({
    localLoginEnabled: z.boolean().optional(),
    googleOAuthEnabled: z.boolean().optional(),
    linkedinOAuthEnabled: z.boolean().optional(),
  })
  .default({});

export const seoSettingsSchema = z.object({
  defaultTitle: z.string().trim().max(120).default("Growavro"),
  defaultDescription: z.string().trim().max(220).default("Growavro digital services."),
  defaultOgImage: z.string().trim().max(500).default("/images/growavro-og-cover.png"),
  defaultTwitterCard: z.string().trim().max(80).default("summary_large_image"),
  canonicalBaseUrl: z.string().trim().url().or(z.literal("")).default(""),
  siteName: z.string().trim().max(120).default("Growavro"),
  titleTemplate: z.string().trim().max(120).default("%s - Growavro"),
  organization: safeSettingsObject,
  professionalService: safeSettingsObject,
  verification: safeSettingsObject,
  indexing: safeSettingsObject,
  pages: z.record(safeSettingsObject).default({}),
});

export const websiteSettingsSchema = z.object({
  general: safeSettingsObject,
  branding: safeSettingsObject,
  socialProfiles: safeSettingsObject,
  forms: safeSettingsObject,
  footer: safeSettingsObject,
  featureFlags: safeSettingsObject,
  authentication: authenticationSettingsSchema,
  maintenanceMode: safeSettingsObject,
});
