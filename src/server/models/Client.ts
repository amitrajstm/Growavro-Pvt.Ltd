import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const CLIENT_STATUSES = ["prospect", "active", "inactive", "on-hold"] as const;

const clientNoteSchema = new Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const billingDetailsSchema = new Schema(
  {
    billingName: { type: String, trim: true, maxlength: 180 },
    billingEmail: { type: String, trim: true, lowercase: true, maxlength: 320 },
    address: { type: String, trim: true, maxlength: 1000 },
    taxId: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false },
);

const clientSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    company: { type: String, trim: true, maxlength: 180 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    emailNormalized: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    phone: { type: String, trim: true, maxlength: 80 },
    country: { type: String, trim: true, maxlength: 120 },
    industry: { type: String, trim: true, maxlength: 160 },
    status: { type: String, enum: CLIENT_STATUSES, default: "prospect", index: true },
    associatedUserId: { type: Schema.Types.ObjectId, ref: "User" },
    projects: [{ type: Schema.Types.ObjectId, ref: "Project" }],
    maintenancePlans: [{ type: Schema.Types.ObjectId, ref: "MaintenancePlan" }],
    notes: { type: [clientNoteSchema], default: [] },
    billingInformation: billingDetailsSchema,
    sourceLeadId: { type: Schema.Types.ObjectId, ref: "Lead" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    archivedAt: { type: Date },
  },
  { timestamps: true },
);

clientSchema.index({ emailNormalized: 1 }, { unique: true });
clientSchema.index({ associatedUserId: 1 });
clientSchema.index({ status: 1, updatedAt: -1 });
clientSchema.index({ name: "text", company: "text", email: "text", industry: "text" });

export type ClientDocument = InferSchemaType<typeof clientSchema> & { _id: Types.ObjectId };

export const ClientModel =
  (models.Client as Model<ClientDocument> | undefined) ??
  model<ClientDocument>("Client", clientSchema);
