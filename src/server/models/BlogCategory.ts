import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";

const { Schema, model, models } = mongoose;

const blogCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 1000 },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 170 },
    published: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, min: 0, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

blogCategorySchema.index({ normalizedName: 1 }, { unique: true });
blogCategorySchema.index({ slug: 1 }, { unique: true });
blogCategorySchema.index({ displayOrder: 1, name: 1 });
blogCategorySchema.index({ name: "text", description: "text" });

export type BlogCategoryDocument = InferSchemaType<typeof blogCategorySchema> & {
  _id: Types.ObjectId;
};

export const BlogCategoryModel =
  (models.BlogCategory as Model<BlogCategoryDocument> | undefined) ??
  model<BlogCategoryDocument>("BlogCategory", blogCategorySchema);
