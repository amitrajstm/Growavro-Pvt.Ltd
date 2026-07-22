import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "proposal-sent",
  "negotiation",
  "converted",
  "lost",
] as const;

export const LEAD_SOURCES = [
  "contact-form",
  "quote-form",
  "manual",
  "referral",
  "social",
  "other",
] as const;

const leadNoteSchema = new Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const leadSourceSchema = new Schema(
  {
    source: { type: String, enum: LEAD_SOURCES, required: true },
    sourceId: { type: Schema.Types.ObjectId },
    sourceModel: { type: String, trim: true, maxlength: 80 },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const leadSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    company: { type: String, trim: true, maxlength: 180 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    emailNormalized: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    phone: { type: String, trim: true, maxlength: 80 },
    country: { type: String, trim: true, maxlength: 120 },
    service: { type: String, trim: true, maxlength: 180 },
    budget: { type: String, trim: true, maxlength: 120 },
    timeline: { type: String, trim: true, maxlength: 120 },
    source: { type: String, enum: LEAD_SOURCES, required: true, default: "manual", index: true },
    status: { type: String, enum: LEAD_STATUSES, default: "new", index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", index: true },
    score: { type: Number, min: 0, max: 100 },
    tags: { type: [String], default: [] },
    notes: { type: [leadNoteSchema], default: [] },
    sourceHistory: { type: [leadSourceSchema], default: [] },
    nextFollowUpAt: { type: Date, index: true },
    convertedClientId: { type: Schema.Types.ObjectId, ref: "Client" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

leadSchema.index({ emailNormalized: 1, createdAt: -1 });
leadSchema.index({ status: 1, updatedAt: -1 });
leadSchema.index({ status: 1, assignedTo: 1, nextFollowUpAt: 1 });
leadSchema.index({ source: 1, createdAt: -1 });
leadSchema.index({ tags: 1 });
leadSchema.index({ name: "text", company: "text", email: "text", service: "text", tags: "text" });

export type LeadDocument = InferSchemaType<typeof leadSchema> & { _id: Types.ObjectId };

export const LeadModel =
  (models.Lead as Model<LeadDocument> | undefined) ?? model<LeadDocument>("Lead", leadSchema);
