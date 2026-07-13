import { z } from "zod";
import { MILESTONE_STATUSES } from "@/server/models/Delivery";
import { PROJECT_STATUSES } from "@/server/models/Project";

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers, hyphens only");
const optionalUrl = z.string().url().optional().or(z.literal(""));

export const serviceInputSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug,
  shortDescription: z.string().trim().min(2).max(500),
  fullDescription: z.string().trim().max(8000).optional().default(""),
  category: z.string().trim().min(1).max(120),
  icon: z.string().trim().max(80).optional(),
  heroImage: optionalUrl,
  deliverables: z.array(z.string().trim().min(1).max(240)).default([]),
  benefits: z.array(z.string().trim().min(1).max(240)).default([]),
  processSteps: z.array(z.string().trim().min(1).max(240)).default([]),
  technologies: z.array(z.string().trim().min(1).max(120)).default([]),
  industries: z.array(z.string().trim().min(1).max(120)).default([]),
  faqs: z.array(z.object({ q: z.string().trim().min(1), a: z.string().trim().min(1) })).default([]),
  relatedServices: z.array(z.string()).default([]),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(160).optional(),
  canonicalOverride: optionalUrl,
  ogImage: optionalUrl,
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const projectInputSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug,
  clientName: z.string().trim().min(2).max(160),
  clientCompany: z.string().trim().max(180).optional(),
  clientCountry: z.string().trim().max(120).optional(),
  industry: z.string().trim().max(120).optional(),
  services: z.array(z.string().trim().min(1).max(120)).default([]),
  technologies: z.array(z.string().trim().min(1).max(120)).default([]),
  summary: z.string().trim().max(500).optional(),
  description: z.string().trim().max(8000).optional(),
  challenge: z.string().trim().max(4000).optional(),
  solution: z.string().trim().max(4000).optional(),
  features: z.array(z.string().trim().min(1).max(240)).default([]),
  results: z
    .array(z.object({ label: z.string().trim().min(1), value: z.string().trim().min(1) }))
    .default([]),
  startDate: z.string().date(),
  expectedDeliveryDate: z.string().date(),
  actualDeliveryDate: z.string().date().optional().or(z.literal("")),
  status: z.enum(PROJECT_STATUSES).default("new"),
  progress: z.number().min(0).max(100).default(0),
  images: z.array(z.string().url()).default([]),
  liveUrl: optionalUrl,
  appUrl: optionalUrl,
  githubUrl: optionalUrl,
  internalNotes: z.string().trim().max(4000).optional(),
  clientNotes: z.string().trim().max(4000).optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(160).optional(),
  ogImage: optionalUrl,
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
});

export const milestoneInputSchema = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(2000).default(""),
  status: z.enum(MILESTONE_STATUSES).default("not_started"),
  dueDate: z.string().date().optional().or(z.literal("")),
  completedAt: z.string().date().optional().or(z.literal("")),
  progress: z.number().min(0).max(100).default(0),
  clientVisible: z.boolean().default(true),
  notes: z.string().trim().max(4000).optional(),
  order: z.number().int().min(0).default(0),
});
