import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const faqSchema = new Schema(
  {
    q: { type: String, required: true, trim: true },
    a: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const serviceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 500 },
    fullDescription: { type: String, trim: true, default: "" },
    category: { type: String, required: true, trim: true, maxlength: 120 },
    icon: { type: String, trim: true, default: "Sparkles" },
    heroImage: { type: String, trim: true },
    deliverables: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    processSteps: { type: [String], default: [] },
    technologies: { type: [String], default: [] },
    industries: { type: [String], default: [] },
    faqs: { type: [faqSchema], default: [] },
    relatedServices: [{ type: Schema.Types.ObjectId, ref: "Service" }],
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 160 },
    canonicalOverride: { type: String, trim: true },
    ogImage: { type: String, trim: true },
    featured: { type: Boolean, default: false, index: true },
    published: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

serviceSchema.index({ slug: 1 }, { unique: true });
serviceSchema.index({ published: 1, featured: 1, displayOrder: 1 });
serviceSchema.index({ title: "text", shortDescription: "text", category: "text" });

export type ServiceDocument = InferSchemaType<typeof serviceSchema> & { _id: Types.ObjectId };

export const ServiceModel =
  (models.Service as Model<ServiceDocument> | undefined) ??
  model<ServiceDocument>("Service", serviceSchema);
