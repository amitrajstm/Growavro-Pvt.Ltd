import type {
  ClientRecord,
  ContactMessageRecord,
  InternalNoteRecord,
  LeadRecord,
  QuoteRequestRecord,
} from "@/features/admin/types";
import type { ClientDocument } from "@/server/models/Client";
import type { ContactSubmissionDocument } from "@/server/models/ContactSubmission";
import type { LeadDocument } from "@/server/models/Lead";
import type { QuoteRequestDocument } from "@/server/models/QuoteRequest";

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

function notes(value: unknown): InternalNoteRecord[] {
  if (!Array.isArray(value)) return [];
  return value.map((note) => {
    const row = note as {
      _id?: unknown;
      id?: unknown;
      body?: string;
      createdBy?: unknown;
      createdAt?: Date | string;
    };
    return {
      id: id(row._id ?? row.id) ?? "",
      body: row.body ?? "",
      createdBy: id(row.createdBy),
      createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    };
  });
}

export function leadRecord(doc: LeadDocument): LeadRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    company: optional(doc.company),
    email: doc.email,
    phone: optional(doc.phone),
    country: optional(doc.country),
    service: optional(doc.service),
    budget: optional(doc.budget),
    timeline: optional(doc.timeline),
    source: doc.source,
    status: doc.status,
    assignedTo: id(doc.assignedTo),
    score: optional(doc.score),
    tags: doc.tags ?? [],
    notes: notes(doc.notes),
    sourceHistory: (doc.sourceHistory ?? []).map((source) => ({
      source: source.source,
      sourceId: id(source.sourceId),
      sourceModel: optional(source.sourceModel),
      submittedAt: iso(source.submittedAt) ?? iso(doc.createdAt)!,
    })),
    nextFollowUpAt: iso(doc.nextFollowUpAt),
    convertedClientId: id(doc.convertedClientId),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function contactMessageRecord(doc: ContactSubmissionDocument): ContactMessageRecord {
  return {
    id: doc._id.toString(),
    userId: id(doc.userId),
    name: doc.name,
    email: doc.email,
    phone: optional(doc.phone),
    company: optional(doc.company),
    country: optional(doc.country),
    service: optional(doc.service),
    budget: optional(doc.budget),
    timeline: optional(doc.timeline),
    message: doc.message,
    preferredContactMethod: optional(doc.preferredContactMethod),
    sourceRoute: optional(doc.sourceRoute),
    status: doc.status,
    assignedTo: id(doc.assignedTo),
    internalNotes: notes(doc.internalNotes),
    leadId: id(doc.leadId),
    repliedAt: iso(doc.repliedAt),
    archivedAt: iso(doc.archivedAt),
    spamAt: iso(doc.spamAt),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function quoteRequestRecord(doc: QuoteRequestDocument): QuoteRequestRecord {
  return {
    id: doc._id.toString(),
    userId: id(doc.userId),
    name: doc.name,
    email: doc.email,
    phone: optional(doc.phone),
    company: optional(doc.company),
    country: optional(doc.country),
    service: doc.service,
    budget: optional(doc.budget),
    timeline: optional(doc.timeline),
    message: optional(doc.message),
    preferredContactMethod: optional(doc.preferredContactMethod),
    sourceRoute: optional(doc.sourceRoute),
    status: doc.status,
    assignedTo: id(doc.assignedTo),
    internalNotes: notes(doc.internalNotes),
    leadId: id(doc.leadId),
    clientId: id(doc.clientId),
    projectId: id(doc.projectId),
    estimatedAmount: optional(doc.estimatedAmount),
    proposalStatus: doc.proposalStatus ?? "not-started",
    nextFollowUpAt: iso(doc.nextFollowUpAt),
    archivedAt: iso(doc.archivedAt),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}

export function clientRecord(doc: ClientDocument): ClientRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    company: optional(doc.company),
    email: doc.email,
    phone: optional(doc.phone),
    country: optional(doc.country),
    industry: optional(doc.industry),
    status: doc.status,
    associatedUserId: id(doc.associatedUserId),
    projects: (doc.projects ?? []).map((projectId) => projectId.toString()),
    maintenancePlans: (doc.maintenancePlans ?? []).map((planId) => planId.toString()),
    notes: notes(doc.notes),
    billingInformation: doc.billingInformation
      ? {
          billingName: optional(doc.billingInformation.billingName),
          billingEmail: optional(doc.billingInformation.billingEmail),
          address: optional(doc.billingInformation.address),
          taxId: optional(doc.billingInformation.taxId),
        }
      : undefined,
    sourceLeadId: id(doc.sourceLeadId),
    archivedAt: iso(doc.archivedAt),
    createdAt: iso(doc.createdAt)!,
    updatedAt: iso(doc.updatedAt)!,
  };
}
