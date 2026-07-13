import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    lastUsedAt: { type: Date, default: Date.now },
    userAgent: { type: String, maxlength: 500 },
    ipHash: { type: String },
    revoked: { type: Boolean, default: false, index: true },
    revokedAt: { type: Date },
  },
  { timestamps: true },
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revoked: 1, expiresAt: 1 });

export type SessionDocument = InferSchemaType<typeof sessionSchema> & { _id: Types.ObjectId };

export const SessionModel =
  (models.Session as Model<SessionDocument> | undefined) ??
  model<SessionDocument>("Session", sessionSchema);
