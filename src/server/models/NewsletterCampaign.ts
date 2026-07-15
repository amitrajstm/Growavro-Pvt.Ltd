import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import {
  NEWSLETTER_SUBSCRIBER_SOURCES,
  NEWSLETTER_SUBSCRIBER_STATUSES,
} from "./NewsletterSubscriber";

const { Schema, model, models } = mongoose;

export const NEWSLETTER_CAMPAIGN_STATUSES = [
  "draft",
  "scheduled",
  "sending",
  "sent",
  "cancelled",
  "failed",
] as const;

const campaignAudienceSchema = new Schema(
  {
    statuses: { type: [String], enum: NEWSLETTER_SUBSCRIBER_STATUSES, default: ["active"] },
    tags: { type: [String], default: [] },
    sources: { type: [String], enum: NEWSLETTER_SUBSCRIBER_SOURCES, default: [] },
  },
  { _id: false },
);

const campaignStatisticsSchema = new Schema(
  {
    targeted: { type: Number, default: 0, min: 0 },
    queued: { type: Number, default: 0, min: 0 },
    delivered: { type: Number, default: 0, min: 0 },
    failed: { type: Number, default: 0, min: 0 },
    opened: { type: Number, min: 0 },
    clicked: { type: Number, min: 0 },
    unsubscribed: { type: Number, min: 0 },
  },
  { _id: false },
);

const campaignFailureSchema = new Schema(
  {
    email: { type: String, trim: true, lowercase: true, maxlength: 320 },
    reason: { type: String, trim: true, maxlength: 500 },
    failedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const newsletterCampaignSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    subject: { type: String, required: true, trim: true, maxlength: 180 },
    previewText: { type: String, trim: true, maxlength: 220 },
    content: { type: [Schema.Types.Mixed], default: [] },
    status: {
      type: String,
      enum: NEWSLETTER_CAMPAIGN_STATUSES,
      default: "draft",
      index: true,
      required: true,
    },
    audience: { type: campaignAudienceSchema, default: () => ({ statuses: ["active"] }) },
    senderName: { type: String, required: true, trim: true, maxlength: 120 },
    senderEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    replyTo: { type: String, trim: true, lowercase: true, maxlength: 320 },
    scheduledAt: { type: Date, index: true },
    sentAt: { type: Date },
    cancelledAt: { type: Date },
    statistics: { type: campaignStatisticsSchema, default: () => ({}) },
    failures: { type: [campaignFailureSchema], default: [] },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

newsletterCampaignSchema.index({ status: 1, scheduledAt: 1 });
newsletterCampaignSchema.index({ name: "text", subject: "text", previewText: "text" });

export type NewsletterCampaignDocument = InferSchemaType<typeof newsletterCampaignSchema> & {
  _id: Types.ObjectId;
};

export const NewsletterCampaignModel =
  (models.NewsletterCampaign as Model<NewsletterCampaignDocument> | undefined) ??
  model<NewsletterCampaignDocument>("NewsletterCampaign", newsletterCampaignSchema);
