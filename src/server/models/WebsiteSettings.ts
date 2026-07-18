import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const websiteSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    general: { type: Schema.Types.Mixed, default: {} },
    branding: { type: Schema.Types.Mixed, default: { officialLogo: "/Growavro-Logo.png" } },
    socialProfiles: { type: Schema.Types.Mixed, default: {} },
    forms: { type: Schema.Types.Mixed, default: {} },
    footer: { type: Schema.Types.Mixed, default: {} },
    featureFlags: { type: Schema.Types.Mixed, default: {} },
    authentication: {
      type: Schema.Types.Mixed,
      default: {
        localLoginEnabled: true,
        googleOAuthEnabled: true,
        linkedinOAuthEnabled: true,
      },
    },
    maintenanceMode: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export type WebsiteSettingsDocument = InferSchemaType<typeof websiteSettingsSchema> & {
  _id: Types.ObjectId;
};

export const WebsiteSettingsModel =
  (models.WebsiteSettings as Model<WebsiteSettingsDocument> | undefined) ??
  model<WebsiteSettingsDocument>("WebsiteSettings", websiteSettingsSchema);
