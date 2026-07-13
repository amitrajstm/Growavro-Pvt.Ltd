import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const SUBMISSION_STATUSES = ["new", "reviewed", "contacted", "closed", "spam"] as const;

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
    status: { type: String, enum: SUBMISSION_STATUSES, default: "new", index: true },
    ipHash: { type: String },
    userAgent: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

contactSubmissionSchema.index({ createdAt: -1 });
contactSubmissionSchema.index({ email: 1, createdAt: -1 });

export type ContactSubmissionDocument = InferSchemaType<typeof contactSubmissionSchema> & {
  _id: Types.ObjectId;
};

export const ContactSubmissionModel =
  (models.ContactSubmission as Model<ContactSubmissionDocument> | undefined) ??
  model<ContactSubmissionDocument>("ContactSubmission", contactSubmissionSchema);
