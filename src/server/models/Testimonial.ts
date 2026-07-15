import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import { mediaReferenceSchema } from "./ContentShared";

const { Schema, model, models } = mongoose;

const testimonialSchema = new Schema(
  {
    clientName: { type: String, required: true, trim: true, maxlength: 140 },
    clientRole: { type: String, trim: true, maxlength: 140 },
    company: { type: String, trim: true, maxlength: 160 },
    country: { type: String, trim: true, maxlength: 120 },
    avatar: { type: mediaReferenceSchema, default: undefined },
    review: { type: String, required: true, trim: true, maxlength: 2400 },
    rating: { type: Number, min: 1, max: 5 },
    serviceId: { type: Schema.Types.ObjectId, ref: "Service" },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", index: true },
    featured: { type: Boolean, default: false, index: true },
    published: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, min: 0, default: 0 },
    seedSource: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

testimonialSchema.index({ displayOrder: 1, updatedAt: -1 });
testimonialSchema.index({ clientName: "text", company: "text", review: "text", country: "text" });

export type TestimonialDocument = InferSchemaType<typeof testimonialSchema> & {
  _id: Types.ObjectId;
};

export const TestimonialModel =
  (models.Testimonial as Model<TestimonialDocument> | undefined) ??
  model<TestimonialDocument>("Testimonial", testimonialSchema);
