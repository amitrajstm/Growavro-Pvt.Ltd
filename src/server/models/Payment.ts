import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const PAYMENT_STATUSES = [
  "pending",
  "processing",
  "paid",
  "failed",
  "partially-refunded",
  "refunded",
  "cancelled",
] as const;

export const PAYMENT_METHODS = [
  "bank-transfer",
  "upi",
  "cash",
  "card",
  "razorpay",
  "stripe",
  "other",
] as const;

const paymentSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: "Client", index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", index: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    provider: { type: String, trim: true, maxlength: 80 },
    providerOrderId: { type: String, trim: true, maxlength: 180 },
    providerTransactionId: { type: String, trim: true, maxlength: 180 },
    providerSignature: { type: String, trim: true, maxlength: 300, select: false },
    idempotencyKey: { type: String, trim: true, maxlength: 180 },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
    paidAt: { type: Date },
    failedAt: { type: Date },
    refundedAmount: { type: Number, min: 0, default: 0 },
    dueDate: { type: Date, index: true },
    notes: { type: String, trim: true, maxlength: 2000 },
    receiptMediaId: { type: Schema.Types.ObjectId, ref: "MediaAsset" },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ clientId: 1, createdAt: -1 });
paymentSchema.index({ invoiceId: 1, status: 1 });
paymentSchema.index({ provider: 1, providerTransactionId: 1 });
paymentSchema.index({ provider: 1, providerOrderId: 1 });
paymentSchema.index({ idempotencyKey: 1 }, { sparse: true });

export type PaymentDocument = InferSchemaType<typeof paymentSchema> & { _id: Types.ObjectId };

export const PaymentModel =
  (models.Payment as Model<PaymentDocument> | undefined) ??
  model<PaymentDocument>("Payment", paymentSchema);
