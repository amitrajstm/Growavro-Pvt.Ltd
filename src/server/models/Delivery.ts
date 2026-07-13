import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const MILESTONE_STATUSES = [
  "not_started",
  "in_progress",
  "blocked",
  "in_review",
  "completed",
] as const;

const milestoneSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, default: "" },
    status: { type: String, enum: MILESTONE_STATUSES, default: "not_started" },
    dueDate: { type: Date },
    completedAt: { type: Date },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    clientVisible: { type: Boolean, default: true },
    notes: { type: String, trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const deliveryFileSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    sizeKB: { type: Number, required: true, min: 0 },
    category: {
      type: String,
      enum: ["source", "docs", "design", "credentials", "report", "invoice", "deployment"],
      required: true,
    },
    storageUrl: { type: String, trim: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const revisionRequestSchema = new Schema(
  {
    note: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false },
  },
  { _id: true },
);

const deliverySchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, unique: true },
    clientId: { type: Schema.Types.ObjectId, ref: "User" },
    clientEmail: { type: String, trim: true, lowercase: true },
    overallProgress: { type: Number, min: 0, max: 100, default: 0 },
    status: { type: String, trim: true },
    deliveryDate: { type: Date },
    liveWebsiteUrl: { type: String, trim: true },
    appDownloadUrl: { type: String, trim: true },
    deploymentDetails: { type: String, trim: true },
    hostingDetails: { type: String, trim: true },
    clientInstructions: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    revisionRequests: { type: [revisionRequestSchema], default: [] },
    milestones: { type: [milestoneSchema], default: [] },
    readyForReview: { type: Boolean, default: false },
    deliveredAt: { type: Date },
    files: { type: [deliveryFileSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

deliverySchema.index({ projectId: 1 }, { unique: true });
deliverySchema.index({ clientId: 1, readyForReview: 1 });

export type DeliveryDocument = InferSchemaType<typeof deliverySchema> & { _id: Types.ObjectId };

export const DeliveryModel =
  (models.Delivery as Model<DeliveryDocument> | undefined) ??
  model<DeliveryDocument>("Delivery", deliverySchema);
