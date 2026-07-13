import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

export const PROJECT_STATUSES = [
  "new",
  "planning",
  "design",
  "development",
  "testing",
  "review",
  "delivered",
  "maintenance",
  "on_hold",
  "cancelled",
] as const;

const resultSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const projectSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    clientName: { type: String, required: true, trim: true, maxlength: 160 },
    clientCompany: { type: String, trim: true, maxlength: 180 },
    clientCountry: { type: String, trim: true, maxlength: 120 },
    industry: { type: String, trim: true, maxlength: 120 },
    services: { type: [String], default: [] },
    technologies: { type: [String], default: [] },
    summary: { type: String, trim: true, maxlength: 500 },
    description: { type: String, trim: true, default: "" },
    challenge: { type: String, trim: true, default: "" },
    solution: { type: String, trim: true, default: "" },
    features: { type: [String], default: [] },
    results: { type: [resultSchema], default: [] },
    startDate: { type: Date, required: true },
    expectedDeliveryDate: { type: Date, required: true },
    actualDeliveryDate: { type: Date },
    status: { type: String, enum: PROJECT_STATUSES, default: "new", index: true },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    images: { type: [String], default: [] },
    liveUrl: { type: String, trim: true },
    appUrl: { type: String, trim: true },
    githubUrl: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    clientNotes: { type: String, trim: true },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 160 },
    ogImage: { type: String, trim: true },
    featured: { type: Boolean, default: false, index: true },
    published: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

projectSchema.index({ slug: 1 }, { unique: true });
projectSchema.index({ published: 1, featured: 1, status: 1 });
projectSchema.index({ title: "text", summary: "text", clientCompany: "text", industry: "text" });

export type ProjectDocument = InferSchemaType<typeof projectSchema> & { _id: Types.ObjectId };
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const ProjectModel =
  (models.Project as Model<ProjectDocument> | undefined) ??
  model<ProjectDocument>("Project", projectSchema);
