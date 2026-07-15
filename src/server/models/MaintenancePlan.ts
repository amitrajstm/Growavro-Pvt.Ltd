import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const MAINTENANCE_PLAN_STATUSES = [
  "draft",
  "active",
  "paused",
  "expired",
  "cancelled",
] as const;

export const BILLING_CYCLES = ["monthly", "quarterly", "half-yearly", "yearly", "custom"] as const;

const maintenancePlanSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    includedServices: { type: [String], default: [] },
    billingCycle: { type: String, enum: BILLING_CYCLES, required: true, default: "monthly" },
    amount: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    startDate: { type: Date, required: true, index: true },
    renewalDate: { type: Date, index: true },
    endDate: { type: Date },
    status: {
      type: String,
      enum: MAINTENANCE_PLAN_STATUSES,
      default: "draft",
      required: true,
      index: true,
    },
    supportHours: { type: String, trim: true, maxlength: 180 },
    responseSla: { type: String, trim: true, maxlength: 180 },
    internalNotes: { type: String, trim: true, maxlength: 3000 },
    clientNotes: { type: String, trim: true, maxlength: 3000 },
    invoiceIds: { type: [Schema.Types.ObjectId], ref: "Invoice", default: [] },
    paymentIds: { type: [Schema.Types.ObjectId], ref: "Payment", default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

maintenancePlanSchema.index({ status: 1, renewalDate: 1 });
maintenancePlanSchema.index({ clientId: 1, status: 1 });
maintenancePlanSchema.index({ name: "text", description: "text", includedServices: "text" });

export type MaintenancePlanDocument = InferSchemaType<typeof maintenancePlanSchema> & {
  _id: Types.ObjectId;
};

export const MaintenancePlanModel =
  (models.MaintenancePlan as Model<MaintenancePlanDocument> | undefined) ??
  model<MaintenancePlanDocument>("MaintenancePlan", maintenancePlanSchema);
