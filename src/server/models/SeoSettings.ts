import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const pageSeoSchema = new Schema(
  {
    title: { type: String, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 220 },
    canonicalPath: { type: String, trim: true, maxlength: 240 },
    ogImage: { type: String, trim: true, maxlength: 500 },
    robots: { type: String, trim: true, maxlength: 80 },
  },
  { _id: false },
);

const seoSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    defaultTitle: { type: String, trim: true, maxlength: 120 },
    defaultDescription: { type: String, trim: true, maxlength: 220 },
    defaultOgImage: { type: String, trim: true, maxlength: 500 },
    defaultTwitterCard: { type: String, trim: true, maxlength: 80, default: "summary_large_image" },
    canonicalBaseUrl: { type: String, trim: true, maxlength: 300 },
    siteName: { type: String, trim: true, maxlength: 120, default: "Growavro" },
    titleTemplate: { type: String, trim: true, maxlength: 120, default: "%s - Growavro" },
    organization: { type: Schema.Types.Mixed, default: {} },
    professionalService: { type: Schema.Types.Mixed, default: {} },
    verification: { type: Schema.Types.Mixed, default: {} },
    indexing: { type: Schema.Types.Mixed, default: {} },
    pages: { type: Map, of: pageSeoSchema, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export type SeoSettingsDocument = InferSchemaType<typeof seoSettingsSchema> & {
  _id: Types.ObjectId;
};

export const SeoSettingsModel =
  (models.SeoSettings as Model<SeoSettingsDocument> | undefined) ??
  model<SeoSettingsDocument>("SeoSettings", seoSettingsSchema);
