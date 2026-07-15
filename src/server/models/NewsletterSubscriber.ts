import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const NEWSLETTER_SUBSCRIBER_STATUSES = [
  "pending",
  "active",
  "unsubscribed",
  "bounced",
  "complained",
] as const;

export const NEWSLETTER_SUBSCRIBER_SOURCES = [
  "footer",
  "blog",
  "contact",
  "admin",
  "import",
  "other",
] as const;

const consentSchema = new Schema(
  {
    accepted: { type: Boolean, default: false },
    acceptedAt: { type: Date },
    source: { type: String, trim: true, maxlength: 120 },
    ipHash: { type: String },
    userAgent: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const newsletterSubscriberSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    emailNormalized: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    name: { type: String, trim: true, maxlength: 160 },
    status: {
      type: String,
      enum: NEWSLETTER_SUBSCRIBER_STATUSES,
      default: "pending",
      index: true,
      required: true,
    },
    source: {
      type: String,
      enum: NEWSLETTER_SUBSCRIBER_SOURCES,
      default: "other",
      index: true,
      required: true,
    },
    tags: { type: [String], default: [], index: true },
    verified: { type: Boolean, default: false },
    verificationTokenHash: { type: String, select: false },
    verificationExpiresAt: { type: Date },
    consent: { type: consentSchema, default: () => ({ accepted: false }) },
    subscribedAt: { type: Date, index: true },
    unsubscribedAt: { type: Date },
    bounceReason: { type: String, trim: true, maxlength: 500 },
    archivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

newsletterSubscriberSchema.index({ emailNormalized: 1 }, { unique: true });
newsletterSubscriberSchema.index({ status: 1, subscribedAt: -1 });
newsletterSubscriberSchema.index({ source: 1, createdAt: -1 });
newsletterSubscriberSchema.index({ tags: 1, status: 1 });

export type NewsletterSubscriberDocument = InferSchemaType<typeof newsletterSubscriberSchema> & {
  _id: Types.ObjectId;
};

export const NewsletterSubscriberModel =
  (models.NewsletterSubscriber as Model<NewsletterSubscriberDocument> | undefined) ??
  model<NewsletterSubscriberDocument>("NewsletterSubscriber", newsletterSubscriberSchema);
