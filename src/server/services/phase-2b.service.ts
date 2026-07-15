import { ApiError } from "@/server/http/errors";
import { ClientModel, type ClientDocument } from "@/server/models/Client";
import {
  ContactSubmissionModel,
  type ContactSubmissionDocument,
} from "@/server/models/ContactSubmission";
import { LEAD_SOURCES, LeadModel, type LeadDocument } from "@/server/models/Lead";
import { QuoteRequestModel, type QuoteRequestDocument } from "@/server/models/QuoteRequest";
import {
  clientRecord,
  contactMessageRecord,
  leadRecord,
  quoteRequestRecord,
} from "@/server/serializers/phase-2b";
import { normalizeEmail } from "@/server/utils/crypto";

export interface Phase2BListOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  source?: string;
  service?: string;
  sort?: string;
}

type LeadSource = (typeof LEAD_SOURCES)[number];

function paging(options: Phase2BListOptions) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 50));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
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

function optionalDate(value: unknown): Date | undefined {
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

function sourceHistoryEntry(input: {
  source: LeadSource;
  sourceId?: unknown;
  sourceModel?: string;
  submittedAt?: Date;
}) {
  return {
    source: input.source,
    sourceId: input.sourceId,
    sourceModel: input.sourceModel,
    submittedAt: input.submittedAt ?? new Date(),
  };
}

function hasSource(lead: LeadDocument, sourceId: unknown, sourceModel: string): boolean {
  if (!sourceId) return false;
  return (lead.sourceHistory ?? []).some(
    (source) =>
      source.sourceModel === sourceModel && source.sourceId?.toString() === String(sourceId),
  );
}

function mergeLeadField(lead: LeadDocument, key: keyof LeadDocument, value: unknown) {
  if (lead[key] || value === undefined || value === null || value === "") return;
  (lead as unknown as Record<string, unknown>)[key as string] = value;
}

async function upsertClientFromLead(lead: LeadDocument, userId?: string): Promise<ClientDocument> {
  const emailNormalized = normalizeEmail(lead.email);
  const patch = {
    name: lead.name,
    company: lead.company,
    email: lead.email,
    emailNormalized,
    phone: lead.phone,
    country: lead.country,
    industry: lead.service,
    sourceLeadId: lead._id,
    updatedBy: userId,
  };
  const existing = await ClientModel.findOne({ emailNormalized });
  if (existing) {
    mergeClientField(existing, "name", patch.name);
    mergeClientField(existing, "company", patch.company);
    mergeClientField(existing, "phone", patch.phone);
    mergeClientField(existing, "country", patch.country);
    mergeClientField(existing, "industry", patch.industry);
    if (!existing.sourceLeadId) existing.set({ sourceLeadId: lead._id });
    existing.set({ updatedBy: userId });
    await existing.save();
    return existing;
  }
  return ClientModel.create({
    ...patch,
    status: "prospect",
    createdBy: userId,
  });
}

function mergeClientField(client: ClientDocument, key: keyof ClientDocument, value: unknown) {
  if (client[key] || value === undefined || value === null || value === "") return;
  (client as unknown as Record<string, unknown>)[key as string] = value;
}

export async function createOrAssociateLead(input: {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  country?: string;
  service?: string;
  budget?: string;
  timeline?: string;
  source: LeadSource;
  sourceId?: unknown;
  sourceModel?: string;
  createdBy?: string;
  submittedAt?: Date;
}) {
  const emailNormalized = normalizeEmail(input.email);
  const sourceModel = input.sourceModel ?? "Manual";
  const existing = await LeadModel.findOne({ emailNormalized, status: { $ne: "lost" } }).sort({
    updatedAt: -1,
  });

  if (existing) {
    mergeLeadField(existing, "name", input.name);
    mergeLeadField(existing, "company", input.company);
    mergeLeadField(existing, "phone", input.phone);
    mergeLeadField(existing, "country", input.country);
    mergeLeadField(existing, "service", input.service);
    mergeLeadField(existing, "budget", input.budget);
    mergeLeadField(existing, "timeline", input.timeline);
    if (!hasSource(existing, input.sourceId, sourceModel)) {
      existing.sourceHistory.push(
        sourceHistoryEntry({
          source: input.source,
          sourceId: input.sourceId,
          sourceModel,
          submittedAt: input.submittedAt,
        }),
      );
    }
    existing.set({ updatedBy: input.createdBy });
    await existing.save();
    return existing;
  }

  return LeadModel.create({
    name: input.name,
    company: input.company,
    email: emailNormalized,
    emailNormalized,
    phone: input.phone,
    country: input.country,
    service: input.service,
    budget: input.budget,
    timeline: input.timeline,
    source: input.source,
    status: "new",
    sourceHistory: [
      sourceHistoryEntry({
        source: input.source,
        sourceId: input.sourceId,
        sourceModel,
        submittedAt: input.submittedAt,
      }),
    ],
    createdBy: input.createdBy,
    updatedBy: input.createdBy,
  });
}

export async function createLeadFromContactSubmission(doc: ContactSubmissionDocument) {
  const lead = await createOrAssociateLead({
    name: doc.name,
    email: doc.email,
    company: cleanString(doc.company),
    phone: cleanString(doc.phone),
    country: cleanString(doc.country),
    service: cleanString(doc.service),
    budget: cleanString(doc.budget),
    timeline: cleanString(doc.timeline),
    source: "contact-form",
    sourceId: doc._id,
    sourceModel: "ContactSubmission",
    submittedAt: doc.createdAt ?? undefined,
  });
  if (!doc.leadId || doc.leadId.toString() !== lead._id.toString()) {
    await ContactSubmissionModel.updateOne({ _id: doc._id }, { $set: { leadId: lead._id } });
  }
  return leadRecord(lead);
}

export async function createLeadFromQuoteRequest(doc: QuoteRequestDocument) {
  const lead = await createOrAssociateLead({
    name: doc.name,
    email: doc.email,
    company: cleanString(doc.company),
    phone: cleanString(doc.phone),
    country: cleanString(doc.country),
    service: doc.service,
    budget: cleanString(doc.budget),
    timeline: cleanString(doc.timeline),
    source: "quote-form",
    sourceId: doc._id,
    sourceModel: "QuoteRequest",
    submittedAt: doc.createdAt ?? undefined,
  });
  if (!doc.leadId || doc.leadId.toString() !== lead._id.toString()) {
    await QuoteRequestModel.updateOne({ _id: doc._id }, { $set: { leadId: lead._id } });
  }
  return leadRecord(lead);
}

export async function listLeads(options: Phase2BListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, [
      "name",
      "company",
      "email",
      "phone",
      "country",
      "service",
      "tags",
    ]),
    ...(options.status ? { status: options.status } : {}),
    ...(options.source ? { source: options.source } : {}),
    ...(options.service ? { service: options.service } : {}),
  };
  const sort: Record<string, 1 | -1> =
    options.sort === "follow-up"
      ? { nextFollowUpAt: 1, updatedAt: -1 }
      : options.sort === "created"
        ? { createdAt: -1 }
        : { updatedAt: -1 };
  const [rows, total] = await Promise.all([
    LeadModel.find(filter).sort(sort).skip(skip).limit(pageSize),
    LeadModel.countDocuments(filter),
  ]);
  return { rows: rows.map(leadRecord), page, pageSize, total };
}

export async function getLead(id: string) {
  const doc = await LeadModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  return leadRecord(doc);
}

export async function createLead(input: Record<string, unknown>, userId: string) {
  const email = normalizeEmail(String(input.email));
  const doc = await LeadModel.create({
    ...input,
    email,
    emailNormalized: email,
    tags: normalizeTags(input.tags),
    nextFollowUpAt: optionalDate(input.nextFollowUpAt),
    createdBy: userId,
    updatedBy: userId,
    sourceHistory: [sourceHistoryEntry({ source: (input.source as LeadSource) ?? "manual" })],
  });
  return leadRecord(doc);
}

export async function updateLead(id: string, input: Record<string, unknown>, userId: string) {
  const patch: Record<string, unknown> = { ...input, updatedBy: userId };
  if (input.email) {
    patch.email = normalizeEmail(String(input.email));
    patch.emailNormalized = patch.email;
  }
  if ("tags" in input) patch.tags = normalizeTags(input.tags);
  if ("nextFollowUpAt" in input) patch.nextFollowUpAt = optionalDate(input.nextFollowUpAt);
  const doc = await LeadModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  return leadRecord(doc);
}

export async function addLeadNote(id: string, body: string, userId: string) {
  const doc = await LeadModel.findByIdAndUpdate(
    id,
    { $push: { notes: { body, createdBy: userId } }, $set: { updatedBy: userId } },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  return leadRecord(doc);
}

export async function deleteLead(id: string) {
  await LeadModel.findByIdAndDelete(id);
}

export async function bulkLeads(ids: string[], patch?: Record<string, unknown>, remove?: boolean) {
  if (remove) {
    await LeadModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  const next = { ...(patch ?? {}) };
  if ("tags" in next) next.tags = normalizeTags(next.tags);
  await LeadModel.updateMany({ _id: { $in: ids } }, { $set: next }, { runValidators: true });
}

export async function convertLeadToClient(id: string, userId: string) {
  const lead = await LeadModel.findById(id);
  if (!lead) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  const client = await upsertClientFromLead(lead, userId);
  const updatedLead = await LeadModel.findByIdAndUpdate(
    id,
    { status: "converted", convertedClientId: client._id, updatedBy: userId },
    { returnDocument: "after", runValidators: true },
  );
  if (!updatedLead) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  return { lead: leadRecord(updatedLead), client: clientRecord(client) };
}

export async function listContactMessages(options: Phase2BListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "email", "company", "message", "service"]),
    ...(options.status ? { status: options.status } : {}),
    ...(options.service ? { service: options.service } : {}),
  };
  const [rows, total] = await Promise.all([
    ContactSubmissionModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    ContactSubmissionModel.countDocuments(filter),
  ]);
  return { rows: rows.map(contactMessageRecord), page, pageSize, total };
}

export async function getContactMessage(id: string) {
  const doc = await ContactSubmissionModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
  return contactMessageRecord(doc);
}

export async function updateContactMessage(
  id: string,
  input: Record<string, unknown>,
  userId: string,
) {
  const patch: Record<string, unknown> = { ...input, updatedBy: userId };
  if (input.status === "replied") patch.repliedAt = new Date();
  if (input.status === "archived") patch.archivedAt = new Date();
  if (input.status === "spam") patch.spamAt = new Date();
  const doc = await ContactSubmissionModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
  return contactMessageRecord(doc);
}

export async function addContactMessageNote(id: string, body: string, userId: string) {
  const doc = await ContactSubmissionModel.findByIdAndUpdate(
    id,
    { $push: { internalNotes: { body, createdBy: userId } }, $set: { updatedBy: userId } },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
  return contactMessageRecord(doc);
}

export async function convertContactMessageToLead(id: string) {
  const doc = await ContactSubmissionModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Contact message not found.");
  const lead = await createLeadFromContactSubmission(doc);
  const updated = await ContactSubmissionModel.findById(id);
  return { message: contactMessageRecord(updated ?? doc), lead };
}

export async function bulkContactMessages(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await ContactSubmissionModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  await ContactSubmissionModel.updateMany(
    { _id: { $in: ids } },
    { $set: patch ?? {} },
    { runValidators: true },
  );
}

export async function deleteContactMessage(id: string) {
  await ContactSubmissionModel.findByIdAndDelete(id);
}

export async function listQuoteRequests(options: Phase2BListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "email", "company", "message", "service"]),
    ...(options.status ? { status: options.status } : {}),
    ...(options.service ? { service: options.service } : {}),
  };
  const [rows, total] = await Promise.all([
    QuoteRequestModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    QuoteRequestModel.countDocuments(filter),
  ]);
  return { rows: rows.map(quoteRequestRecord), page, pageSize, total };
}

export async function getQuoteRequest(id: string) {
  const doc = await QuoteRequestModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
  return quoteRequestRecord(doc);
}

export async function updateQuoteRequest(
  id: string,
  input: Record<string, unknown>,
  userId: string,
) {
  const patch: Record<string, unknown> = { ...input, updatedBy: userId };
  if ("nextFollowUpAt" in input) patch.nextFollowUpAt = optionalDate(input.nextFollowUpAt);
  if (input.status === "archived") patch.archivedAt = new Date();
  const doc = await QuoteRequestModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
  return quoteRequestRecord(doc);
}

export async function addQuoteRequestNote(id: string, body: string, userId: string) {
  const doc = await QuoteRequestModel.findByIdAndUpdate(
    id,
    { $push: { internalNotes: { body, createdBy: userId } }, $set: { updatedBy: userId } },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
  return quoteRequestRecord(doc);
}

export async function convertQuoteRequestToLead(id: string) {
  const doc = await QuoteRequestModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
  const lead = await createLeadFromQuoteRequest(doc);
  const updated = await QuoteRequestModel.findById(id);
  return { quote: quoteRequestRecord(updated ?? doc), lead };
}

export async function convertQuoteRequestToClient(id: string, userId: string) {
  const doc = await QuoteRequestModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Quote request not found.");
  const leadResult = await createLeadFromQuoteRequest(doc);
  const lead = await LeadModel.findById(leadResult.id);
  if (!lead) throw new ApiError(404, "NOT_FOUND", "Lead not found.");
  const client = await upsertClientFromLead(lead, userId);
  const [updatedLead, updatedQuote] = await Promise.all([
    LeadModel.findByIdAndUpdate(
      lead._id,
      { status: "converted", convertedClientId: client._id, updatedBy: userId },
      { returnDocument: "after", runValidators: true },
    ),
    QuoteRequestModel.findByIdAndUpdate(
      id,
      { clientId: client._id, updatedBy: userId },
      { returnDocument: "after", runValidators: true },
    ),
  ]);
  if (!updatedLead || !updatedQuote)
    throw new ApiError(404, "NOT_FOUND", "Conversion records not found.");
  return {
    quote: quoteRequestRecord(updatedQuote),
    lead: leadRecord(updatedLead),
    client: clientRecord(client),
  };
}

export async function bulkQuoteRequests(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await QuoteRequestModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  const next = { ...(patch ?? {}) };
  if ("nextFollowUpAt" in next) next.nextFollowUpAt = optionalDate(next.nextFollowUpAt);
  await QuoteRequestModel.updateMany(
    { _id: { $in: ids } },
    { $set: next },
    { runValidators: true },
  );
}

export async function deleteQuoteRequest(id: string) {
  await QuoteRequestModel.findByIdAndDelete(id);
}

export async function listClients(options: Phase2BListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter: Record<string, unknown> = {
    ...searchOr(options.search, ["name", "company", "email", "phone", "country", "industry"]),
    ...(options.status ? { status: options.status } : {}),
  };
  const [rows, total] = await Promise.all([
    ClientModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    ClientModel.countDocuments(filter),
  ]);
  return { rows: rows.map(clientRecord), page, pageSize, total };
}

export async function getClient(id: string) {
  const doc = await ClientModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Client not found.");
  return clientRecord(doc);
}

export async function createClient(input: Record<string, unknown>, userId: string) {
  const email = normalizeEmail(String(input.email));
  const doc = await ClientModel.create({
    ...input,
    email,
    emailNormalized: email,
    createdBy: userId,
    updatedBy: userId,
  });
  return clientRecord(doc);
}

export async function updateClient(id: string, input: Record<string, unknown>, userId: string) {
  const patch: Record<string, unknown> = { ...input, updatedBy: userId };
  if (input.email) {
    patch.email = normalizeEmail(String(input.email));
    patch.emailNormalized = patch.email;
  }
  const doc = await ClientModel.findByIdAndUpdate(id, patch, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Client not found.");
  return clientRecord(doc);
}
