import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const SUPPORT_TICKET_STATUSES = [
  "open",
  "in-progress",
  "waiting-for-client",
  "resolved",
  "closed",
] as const;

export const SUPPORT_TICKET_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const mediaReferenceSchema = new Schema(
  {
    mediaId: { type: Schema.Types.ObjectId, ref: "MediaAsset" },
    name: { type: String, trim: true, maxlength: 180 },
    url: { type: String, trim: true, maxlength: 500 },
    mimeType: { type: String, trim: true, maxlength: 120 },
    sizeBytes: { type: Number, min: 0 },
  },
  { _id: true },
);

const supportTicketMessageSchema = new Schema(
  {
    authorType: {
      type: String,
      enum: ["client", "admin", "system"],
      required: true,
    },
    authorId: { type: Schema.Types.ObjectId, ref: "User" },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    visibility: {
      type: String,
      enum: ["client", "internal"],
      default: "client",
      index: true,
    },
    attachments: { type: [mediaReferenceSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const supportTicketSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    maintenancePlanId: { type: Schema.Types.ObjectId, ref: "MaintenancePlan", index: true },
    subject: { type: String, required: true, trim: true, maxlength: 180 },
    category: { type: String, required: true, trim: true, maxlength: 120 },
    priority: {
      type: String,
      enum: SUPPORT_TICKET_PRIORITIES,
      default: "normal",
      required: true,
    },
    status: {
      type: String,
      enum: SUPPORT_TICKET_STATUSES,
      default: "open",
      required: true,
      index: true,
    },
    messages: { type: [supportTicketMessageSchema], default: [] },
    attachments: { type: [mediaReferenceSchema], default: [] },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true },
);

supportTicketSchema.index({ clientId: 1, status: 1, updatedAt: -1 });
supportTicketSchema.index({ subject: "text", category: "text", "messages.body": "text" });

export type SupportTicketDocument = InferSchemaType<typeof supportTicketSchema> & {
  _id: Types.ObjectId;
};

export const SupportTicketModel =
  (models.SupportTicket as Model<SupportTicketDocument> | undefined) ??
  model<SupportTicketDocument>("SupportTicket", supportTicketSchema);
