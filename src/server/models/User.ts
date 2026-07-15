import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const USER_ROLES = ["admin", "employee", "client"] as const;
export const AUTH_PROVIDERS = ["local", "google", "linkedin"] as const;
export const USER_STATUSES = ["active", "suspended", "pending"] as const;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, maxlength: 320 },
    emailNormalized: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    passwordHash: { type: String, select: false },
    avatarUrl: { type: String, trim: true },
    phone: { type: String, trim: true, maxlength: 80 },
    company: { type: String, trim: true, maxlength: 180 },
    country: { type: String, trim: true, maxlength: 120 },
    preferredContactMethod: {
      type: String,
      enum: ["email", "phone", "whatsapp"],
      default: "email",
    },
    timeZone: { type: String, trim: true, maxlength: 80 },
    notificationPreferences: {
      projectUpdates: { type: Boolean, default: true },
      invoices: { type: Boolean, default: true },
      payments: { type: Boolean, default: true },
      maintenance: { type: Boolean, default: true },
      support: { type: Boolean, default: true },
      security: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
    },
    accountDeletionRequestedAt: { type: Date },
    role: { type: String, enum: USER_ROLES, default: "client", required: true },
    authProviders: { type: [String], enum: AUTH_PROVIDERS, default: ["local"] },
    emailVerified: { type: Boolean, default: false },
    status: { type: String, enum: USER_STATUSES, default: "pending", required: true },
    permissionVersion: { type: Number, default: 0, min: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ emailNormalized: 1 }, { unique: true });
userSchema.index({ role: 1, status: 1 });

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

export const UserModel =
  (models.User as Model<UserDocument> | undefined) ?? model<UserDocument>("User", userSchema);
