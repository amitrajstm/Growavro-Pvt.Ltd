import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const adminNotificationSchema = new Schema(
  {
    type: { type: String, required: true, trim: true, maxlength: 80, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, trim: true, maxlength: 280 },
    href: { type: String, required: true, trim: true, maxlength: 300 },
    sensitive: { type: Boolean, default: false },
    readAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

adminNotificationSchema.index({ createdAt: -1 });
adminNotificationSchema.index({ readAt: 1, createdAt: -1 });

export type AdminNotificationDocument = InferSchemaType<typeof adminNotificationSchema> & {
  _id: Types.ObjectId;
};

export const AdminNotificationModel =
  (models.AdminNotification as Model<AdminNotificationDocument> | undefined) ??
  model<AdminNotificationDocument>("AdminNotification", adminNotificationSchema);
