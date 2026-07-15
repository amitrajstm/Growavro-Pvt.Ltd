import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const blogTagSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 800 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

blogTagSchema.index({ normalizedName: 1 }, { unique: true });
blogTagSchema.index({ slug: 1 }, { unique: true });
blogTagSchema.index({ name: "text", description: "text" });

export type BlogTagDocument = InferSchemaType<typeof blogTagSchema> & { _id: Types.ObjectId };

export const BlogTagModel =
  (models.BlogTag as Model<BlogTagDocument> | undefined) ??
  model<BlogTagDocument>("BlogTag", blogTagSchema);
