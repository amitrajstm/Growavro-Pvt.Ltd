import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const MEDIA_ASSET_CATEGORIES = [
  "image",
  "document",
  "blog",
  "project",
  "team",
  "testimonial",
  "seo",
  "other",
] as const;

const mediaAssetSchema = new Schema(
  {
    fileName: { type: String, required: true, trim: true, maxlength: 180 },
    originalName: { type: String, required: true, trim: true, maxlength: 240 },
    storageKey: { type: String, required: true, trim: true, unique: true },
    publicUrl: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true, index: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
    altText: { type: String, trim: true, maxlength: 220 },
    caption: { type: String, trim: true, maxlength: 320 },
    folder: { type: String, trim: true, maxlength: 160 },
    category: { type: String, enum: MEDIA_ASSET_CATEGORIES, default: "other", index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

mediaAssetSchema.index({ createdAt: -1 });
mediaAssetSchema.index({ category: 1, createdAt: -1 });
mediaAssetSchema.index({
  fileName: "text",
  originalName: "text",
  altText: "text",
  caption: "text",
});

export type MediaAssetDocument = InferSchemaType<typeof mediaAssetSchema> & {
  _id: Types.ObjectId;
};
export type MediaAssetCategory = (typeof MEDIA_ASSET_CATEGORIES)[number];

export const MediaAssetModel =
  (models.MediaAsset as Model<MediaAssetDocument> | undefined) ??
  model<MediaAssetDocument>("MediaAsset", mediaAssetSchema);
