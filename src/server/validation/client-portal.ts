import { z } from "zod";
import { SUPPORT_TICKET_PRIORITIES, SUPPORT_TICKET_STATUSES } from "../models/SupportTicket.ts";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record id.");
const optionalObjectId = z
  .union([objectId, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : undefined));
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

const mediaReferenceSchema = z.object({
  mediaId: optionalObjectId,
  name: optionalText(180),
  url: optionalText(500),
  mimeType: optionalText(120),
  sizeBytes: z.coerce.number().min(0).optional(),
});

export const revisionRequestSchema = z.object({
  category: z.string().trim().min(1).max(120),
  description: z.string().trim().min(10).max(4000),
  priority: z.enum(SUPPORT_TICKET_PRIORITIES).default("normal"),
  attachments: z.array(mediaReferenceSchema).max(10).default([]),
});

export const deliveryApprovalSchema = z.object({
  type: z.enum(["milestone-approved", "final-approved", "completion-confirmed"]),
  milestoneId: optionalObjectId,
  confirmFinal: z.coerce.boolean().optional(),
  comment: optionalText(2000),
});

export const supportTicketCreateSchema = z.object({
  projectId: optionalObjectId,
  maintenancePlanId: optionalObjectId,
  subject: z.string().trim().min(3).max(180),
  category: z.string().trim().min(2).max(120),
  priority: z.enum(SUPPORT_TICKET_PRIORITIES).default("normal"),
  message: z.string().trim().min(10).max(5000),
  attachments: z.array(mediaReferenceSchema).max(10).default([]),
});

export const supportTicketReplySchema = z.object({
  message: z.string().trim().min(2).max(5000),
  attachments: z.array(mediaReferenceSchema).max(10).default([]),
});

export const supportTicketActionSchema = z.object({
  status: z.enum(SUPPORT_TICKET_STATUSES),
});

export const maintenanceRequestSchema = z.object({
  action: z.enum(["renewal", "upgrade", "cancellation"]),
  message: optionalText(2000),
});

export const clientProfileSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: optionalText(80),
  profileImage: optionalText(500),
  company: optionalText(180),
  country: optionalText(120),
  preferredContactMethod: z.enum(["email", "phone", "whatsapp"]).default("email"),
  timeZone: optionalText(80),
  notificationPreferences: z
    .object({
      projectUpdates: z.coerce.boolean().default(true),
      invoices: z.coerce.boolean().default(true),
      payments: z.coerce.boolean().default(true),
      maintenance: z.coerce.boolean().default(true),
      support: z.coerce.boolean().default(true),
      security: z.coerce.boolean().default(true),
      email: z.coerce.boolean().default(true),
    })
    .default({
      projectUpdates: true,
      invoices: true,
      payments: true,
      maintenance: true,
      support: true,
      security: true,
      email: true,
    }),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8).max(128),
});

export const revokeSessionsSchema = z.object({
  revokeOtherSessions: z.coerce.boolean().default(true),
});

export const paymentOrderSchema = z.object({
  invoiceId: objectId,
});

const razorpayOrderId = z
  .string()
  .trim()
  .regex(/^order_[A-Za-z0-9_-]{1,120}$/, "Invalid order id.");
const razorpayPaymentId = z
  .string()
  .trim()
  .regex(/^pay_[A-Za-z0-9_-]{1,120}$/, "Invalid payment id.");
const razorpaySignature = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{64}$/i, "Invalid payment signature.");

export const paymentVerifySchema = z.object({
  invoiceId: objectId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
});

export const accountDeletionRequestSchema = z.object({
  reason: optionalText(1000),
  confirmation: z
    .string()
    .trim()
    .refine((value) => value === "REQUEST DELETION", {
      message: "Type REQUEST DELETION to submit the request.",
    }),
});
