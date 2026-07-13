import { z } from "zod";

const honeypot = z.string().max(0).optional().or(z.literal(""));

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2).max(160),
  business: z.string().trim().max(180).optional(),
  email: z.string().email().max(320),
  phone: z.string().trim().min(6).max(80),
  country: z.string().trim().min(2).max(120),
  service: z.string().trim().min(1).max(180),
  budget: z.string().trim().min(1).max(120),
  timeline: z.string().trim().min(1).max(120),
  message: z.string().trim().min(10).max(4000),
  contact: z.string().trim().min(1).max(80),
  sourceRoute: z.string().trim().max(300).optional(),
  website: honeypot,
});

export const quoteRequestSchema = z.object({
  service: z.string().trim().min(1).max(180),
  business: z.string().trim().min(1).max(180),
  country: z.string().trim().min(1).max(120),
  description: z.string().trim().min(10).max(4000),
  budget: z.string().trim().min(1).max(120),
  timeline: z.string().trim().min(1).max(120),
  name: z.string().trim().min(2).max(160),
  email: z.string().email().max(320),
  phone: z.string().trim().min(6).max(80),
  sourceRoute: z.string().trim().max(300).optional(),
  website: honeypot,
});
