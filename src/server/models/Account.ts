import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;
import { AUTH_PROVIDERS } from "./User";

const accountSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    provider: { type: String, enum: AUTH_PROVIDERS, required: true },
    providerAccountId: { type: String, required: true, trim: true },
    providerEmail: { type: String, trim: true, lowercase: true },
    tokenMetadata: {
      accessTokenEncrypted: { type: String },
      refreshTokenEncrypted: { type: String },
      expiresAt: { type: Date },
      scope: { type: String },
    },
  },
  { timestamps: true },
);

accountSchema.index({ provider: 1, providerAccountId: 1 }, { unique: true });
accountSchema.index({ provider: 1, providerEmail: 1 });

export type AccountDocument = InferSchemaType<typeof accountSchema> & { _id: Types.ObjectId };

export const AccountModel =
  (models.Account as Model<AccountDocument> | undefined) ??
  model<AccountDocument>("Account", accountSchema);
