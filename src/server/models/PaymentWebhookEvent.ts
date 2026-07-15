import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const paymentWebhookEventSchema = new Schema(
  {
    provider: { type: String, required: true, trim: true, maxlength: 80, index: true },
    eventId: { type: String, required: true, trim: true, maxlength: 180 },
    eventType: { type: String, required: true, trim: true, maxlength: 120, index: true },
    signatureHash: { type: String, trim: true, maxlength: 120 },
    processedAt: { type: Date },
    status: {
      type: String,
      enum: ["received", "processed", "duplicate", "failed"],
      default: "received",
      index: true,
    },
    errorMessage: { type: String, trim: true, maxlength: 500 },
    payloadSummary: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

paymentWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export type PaymentWebhookEventDocument = InferSchemaType<typeof paymentWebhookEventSchema> & {
  _id: Types.ObjectId;
};

export const PaymentWebhookEventModel =
  (models.PaymentWebhookEvent as Model<PaymentWebhookEventDocument> | undefined) ??
  model<PaymentWebhookEventDocument>("PaymentWebhookEvent", paymentWebhookEventSchema);
