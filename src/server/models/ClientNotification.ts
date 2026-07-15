import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const CLIENT_NOTIFICATION_TYPES = [
  "project-update",
  "milestone-completed",
  "delivery-ready-for-review",
  "revision-status-update",
  "invoice-issued",
  "invoice-due-soon",
  "payment-received",
  "payment-failed",
  "maintenance-renewal-due",
  "support-ticket-reply",
  "account-security-alert",
] as const;

const clientNotificationSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    type: { type: String, enum: CLIENT_NOTIFICATION_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, trim: true, maxlength: 500 },
    href: { type: String, required: true, trim: true, maxlength: 300 },
    entityType: { type: String, trim: true, maxlength: 80 },
    entityId: { type: Schema.Types.ObjectId },
    readAt: { type: Date },
    emailStatus: {
      type: String,
      enum: ["not-required", "queued", "sent", "failed", "skipped"],
      default: "not-required",
    },
  },
  { timestamps: true },
);

clientNotificationSchema.index({ clientId: 1, readAt: 1, createdAt: -1 });
clientNotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

export type ClientNotificationDocument = InferSchemaType<typeof clientNotificationSchema> & {
  _id: Types.ObjectId;
};

export const ClientNotificationModel =
  (models.ClientNotification as Model<ClientNotificationDocument> | undefined) ??
  model<ClientNotificationDocument>("ClientNotification", clientNotificationSchema);
