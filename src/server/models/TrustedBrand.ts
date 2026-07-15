import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const trustedBrandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    nameNormalized: { type: String, required: true, trim: true, lowercase: true, maxlength: 180 },
    logoMediaId: { type: Schema.Types.ObjectId, ref: "MediaAsset" },
    logoUrl: { type: String, trim: true, maxlength: 1000 },
    websiteUrl: { type: String, trim: true, maxlength: 1000 },
    altText: { type: String, required: true, trim: true, maxlength: 220 },
    active: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0, index: true },
    openInNewTab: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

trustedBrandSchema.index({ active: 1, displayOrder: 1 });
trustedBrandSchema.index({ nameNormalized: 1 }, { unique: true });
trustedBrandSchema.index({ name: "text", altText: "text" });

export type TrustedBrandDocument = InferSchemaType<typeof trustedBrandSchema> & {
  _id: Types.ObjectId;
};

export const TrustedBrandModel =
  (models.TrustedBrand as Model<TrustedBrandDocument> | undefined) ??
  model<TrustedBrandDocument>("TrustedBrand", trustedBrandSchema);
