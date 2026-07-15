import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const INVOICE_STATUSES = [
  "draft",
  "sent",
  "viewed",
  "partially-paid",
  "paid",
  "overdue",
  "cancelled",
] as const;

const invoiceLineItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 240 },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: true },
);

const invoiceBillingDetailsSchema = new Schema(
  {
    billingName: { type: String, required: true, trim: true, maxlength: 180 },
    billingEmail: { type: String, trim: true, lowercase: true, maxlength: 320 },
    company: { type: String, trim: true, maxlength: 180 },
    address: { type: String, trim: true, maxlength: 500 },
    taxId: { type: String, trim: true, maxlength: 120 },
    country: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true, maxlength: 40 },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    lineItems: { type: [invoiceLineItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    taxTotal: { type: Number, required: true, min: 0 },
    discountType: { type: String, enum: ["fixed", "percentage"] },
    discountValue: { type: Number, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    amountDue: { type: Number, default: 0, min: 0 },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    status: { type: String, enum: INVOICE_STATUSES, default: "draft", required: true, index: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true, index: true },
    sentAt: { type: Date },
    viewedAt: { type: Date },
    paidAt: { type: Date },
    billingDetails: { type: invoiceBillingDetailsSchema, required: true },
    notes: { type: String, trim: true, maxlength: 2000 },
    terms: { type: String, trim: true, maxlength: 3000 },
    internalNotes: { type: String, trim: true, maxlength: 3000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

invoiceSchema.index({ status: 1, dueDate: 1 });
invoiceSchema.index({ clientId: 1, issueDate: -1 });
invoiceSchema.index({ invoiceNumber: "text" });

export type InvoiceDocument = InferSchemaType<typeof invoiceSchema> & { _id: Types.ObjectId };

export const InvoiceModel =
  (models.Invoice as Model<InvoiceDocument> | undefined) ??
  model<InvoiceDocument>("Invoice", invoiceSchema);
