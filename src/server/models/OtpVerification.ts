import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const OTP_PURPOSES = [
  "signup_email_verification",
  "login_verification",
  "forgot_password",
  "email_change_verification",
] as const;

const otpVerificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    emailNormalized: { type: String, required: true, trim: true, lowercase: true, index: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true, index: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attemptCount: { type: Number, default: 0, min: 0 },
    resendCount: { type: Number, default: 0, min: 0 },
    consumed: { type: Boolean, default: false, index: true },
    consumedAt: { type: Date },
    pendingSignup: {
      name: { type: String, trim: true, maxlength: 160 },
      email: { type: String, trim: true, maxlength: 320 },
      passwordHash: { type: String },
      termsAcceptedAt: { type: Date },
      requestIpHash: { type: String, trim: true, maxlength: 120 },
      userAgentHash: { type: String, trim: true, maxlength: 120 },
    },
  },
  { timestamps: true },
);

otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpVerificationSchema.index({ emailNormalized: 1, purpose: 1, consumed: 1, createdAt: -1 });

export type OtpPurpose = (typeof OTP_PURPOSES)[number];
export type OtpVerificationDocument = InferSchemaType<typeof otpVerificationSchema> & {
  _id: Types.ObjectId;
};

export const OtpVerificationModel =
  (models.OtpVerification as Model<OtpVerificationDocument> | undefined) ??
  model<OtpVerificationDocument>("OtpVerification", otpVerificationSchema);
