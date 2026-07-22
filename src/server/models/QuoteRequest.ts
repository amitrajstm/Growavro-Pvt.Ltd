import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const QUOTE_REQUEST_STATUSES = [
  "new",
  "reviewing",
  "contacted",
  "qualified",
  "proposal-sent",
  "negotiation",
  "accepted",
  "rejected",
  "archived",
  "reviewed",
  "closed",
  "spam",
] as const;

const internalNoteSchema = new Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const quoteRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    phone: { type: String, trim: true, maxlength: 80 },
    company: { type: String, trim: true, maxlength: 180 },
    country: { type: String, trim: true, maxlength: 120 },
    service: { type: String, required: true, trim: true, maxlength: 180 },
    budget: { type: String, trim: true, maxlength: 120 },
    timeline: { type: String, trim: true, maxlength: 120 },
    message: { type: String, trim: true, maxlength: 4000 },
    preferredContactMethod: { type: String, trim: true, maxlength: 80 },
    sourceRoute: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: QUOTE_REQUEST_STATUSES, default: "new", index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", index: true },
    internalNotes: { type: [internalNoteSchema], default: [] },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", index: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    estimatedAmount: { type: Number, min: 0 },
    proposalStatus: {
      type: String,
      enum: ["not-started", "drafting", "sent", "accepted", "rejected"],
      default: "not-started",
    },
    nextFollowUpAt: { type: Date, index: true },
    archivedAt: { type: Date },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    ipHash: { type: String },
    userAgent: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

quoteRequestSchema.index({ createdAt: -1 });
quoteRequestSchema.index({ status: 1, createdAt: -1 });
quoteRequestSchema.index({ email: 1, createdAt: -1 });
quoteRequestSchema.index({ service: 1, status: 1, createdAt: -1 });
quoteRequestSchema.index({
  name: "text",
  email: "text",
  company: "text",
  service: "text",
  message: "text",
});

export type QuoteRequestDocument = InferSchemaType<typeof quoteRequestSchema> & {
  _id: Types.ObjectId;
};

export const QuoteRequestModel =
  (models.QuoteRequest as Model<QuoteRequestDocument> | undefined) ??
  model<QuoteRequestDocument>("QuoteRequest", quoteRequestSchema);
