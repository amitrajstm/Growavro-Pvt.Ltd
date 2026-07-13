import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;
import { SUBMISSION_STATUSES } from "./ContactSubmission";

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
    status: { type: String, enum: SUBMISSION_STATUSES, default: "new", index: true },
    ipHash: { type: String },
    userAgent: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

quoteRequestSchema.index({ createdAt: -1 });
quoteRequestSchema.index({ email: 1, createdAt: -1 });

export type QuoteRequestDocument = InferSchemaType<typeof quoteRequestSchema> & {
  _id: Types.ObjectId;
};

export const QuoteRequestModel =
  (models.QuoteRequest as Model<QuoteRequestDocument> | undefined) ??
  model<QuoteRequestDocument>("QuoteRequest", quoteRequestSchema);
