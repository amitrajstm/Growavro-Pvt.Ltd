import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import { PERMISSION_MODULES } from "@/lib/employee-permissions";

const { Schema, model, models } = mongoose;

export const NOTIFICATION_AUDIENCES = ["admin", "employee", "client", "user"] as const;

const adminNotificationSchema = new Schema(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    recipientRole: {
      type: String,
      enum: NOTIFICATION_AUDIENCES,
      default: "admin",
      index: true,
    },
    recipientEmployeeAccessId: {
      type: Schema.Types.ObjectId,
      ref: "EmployeeAccess",
      index: true,
    },
    module: { type: String, enum: PERMISSION_MODULES, index: true },
    entityType: { type: String, trim: true, maxlength: 80 },
    entityId: { type: Schema.Types.ObjectId, index: true },
    type: { type: String, required: true, trim: true, maxlength: 80, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, trim: true, maxlength: 280 },
    href: { type: String, required: true, trim: true, maxlength: 300 },
    sensitive: { type: Boolean, default: false },
    readAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    expiresAt: { type: Date, index: true },
  },
  { timestamps: true },
);

adminNotificationSchema.index({ createdAt: -1 });
adminNotificationSchema.index({ readAt: 1, createdAt: -1 });
adminNotificationSchema.index({ recipientRole: 1, readAt: 1, createdAt: -1 });
adminNotificationSchema.index({ module: 1, recipientRole: 1, readAt: 1, createdAt: -1 });

export type AdminNotificationDocument = InferSchemaType<typeof adminNotificationSchema> & {
  _id: Types.ObjectId;
};

export const AdminNotificationModel =
  (models.AdminNotification as Model<AdminNotificationDocument> | undefined) ??
  model<AdminNotificationDocument>("AdminNotification", adminNotificationSchema);
