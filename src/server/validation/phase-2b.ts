import { z } from "zod";
import { CLIENT_STATUSES } from "../models/Client.ts";
import { CONTACT_MESSAGE_STATUSES } from "../models/ContactSubmission.ts";
import { LEAD_SOURCES, LEAD_STATUSES } from "../models/Lead.ts";
import { QUOTE_REQUEST_STATUSES } from "../models/QuoteRequest.ts";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record id.");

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

export const leadInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  company: optionalText(180),
  email: z.string().trim().email("Enter a valid email").max(320),
  phone: optionalText(80),
  country: optionalText(120),
  service: optionalText(180),
  budget: optionalText(120),
  timeline: optionalText(120),
  source: z.enum(LEAD_SOURCES).default("manual"),
  status: z.enum(LEAD_STATUSES).default("new"),
  assignedTo: optionalObjectId,
  score: z.coerce.number().int().min(0).max(100).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  nextFollowUpAt: optionalDate,
});

export const leadPatchSchema = leadInputSchema.partial();

export const internalNoteInputSchema = z.object({
  body: z.string().trim().min(1, "Note is required").max(4000),
});

export const leadBulkSchema = z.object({
  ids: z.array(objectId).min(1),
  patch: z
    .object({
      status: z.enum(LEAD_STATUSES).optional(),
      assignedTo: optionalObjectId,
      tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    })
    .optional(),
  delete: z.boolean().optional(),
});

export const contactMessagePatchSchema = z.object({
  status: z.enum(CONTACT_MESSAGE_STATUSES).optional(),
  assignedTo: optionalObjectId,
});

export const contactMessageBulkSchema = z.object({
  ids: z.array(objectId).min(1),
  patch: contactMessagePatchSchema.optional(),
  delete: z.boolean().optional(),
});

export const quoteRequestPatchSchema = z.object({
  status: z.enum(QUOTE_REQUEST_STATUSES).optional(),
  assignedTo: optionalObjectId,
  estimatedAmount: z.coerce.number().min(0).optional(),
  proposalStatus: z.enum(["not-started", "drafting", "sent", "accepted", "rejected"]).optional(),
  nextFollowUpAt: optionalDate,
});

export const quoteRequestBulkSchema = z.object({
  ids: z.array(objectId).min(1),
  patch: quoteRequestPatchSchema.optional(),
  delete: z.boolean().optional(),
});

export const clientInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  company: optionalText(180),
  email: z.string().trim().email("Enter a valid email").max(320),
  phone: optionalText(80),
  country: optionalText(120),
  industry: optionalText(160),
  status: z.enum(CLIENT_STATUSES).default("prospect"),
  associatedUserId: optionalObjectId,
});

export const clientPatchSchema = clientInputSchema.partial();
