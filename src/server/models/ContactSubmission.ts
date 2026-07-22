import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const CONTACT_MESSAGE_STATUSES = [
  "new",
  "read",
  "replied",
  "archived",
  "spam",
  "reviewed",
  "contacted",
  "closed",
] as const;

export const SUBMISSION_STATUSES = CONTACT_MESSAGE_STATUSES;

const internalNoteSchema = new Schema(
  {
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const contactSubmissionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320 },
    phone: { type: String, trim: true, maxlength: 80 },
    company: { type: String, trim: true, maxlength: 180 },
    country: { type: String, trim: true, maxlength: 120 },
    service: { type: String, trim: true, maxlength: 180 },
    budget: { type: String, trim: true, maxlength: 120 },
    timeline: { type: String, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    preferredContactMethod: { type: String, trim: true, maxlength: 80 },
    sourceRoute: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: CONTACT_MESSAGE_STATUSES, default: "new", index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", index: true },
    internalNotes: { type: [internalNoteSchema], default: [] },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", index: true },
    repliedAt: { type: Date },
    archivedAt: { type: Date },
    spamAt: { type: Date },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    ipHash: { type: String },
    userAgent: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

contactSubmissionSchema.index({ createdAt: -1 });
contactSubmissionSchema.index({ status: 1, createdAt: -1 });
contactSubmissionSchema.index({ email: 1, createdAt: -1 });
contactSubmissionSchema.index({ service: 1, status: 1, createdAt: -1 });
contactSubmissionSchema.index({
  name: "text",
  email: "text",
  company: "text",
  service: "text",
  message: "text",
});

export type ContactSubmissionDocument = InferSchemaType<typeof contactSubmissionSchema> & {
  _id: Types.ObjectId;
};

export const ContactSubmissionModel =
  (models.ContactSubmission as Model<ContactSubmissionDocument> | undefined) ??
  model<ContactSubmissionDocument>("ContactSubmission", contactSubmissionSchema);
