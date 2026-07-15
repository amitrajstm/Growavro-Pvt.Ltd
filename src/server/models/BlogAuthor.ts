import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import { mediaReferenceSchema, socialLinksSchema } from "./ContentShared";

const { Schema, model, models } = mongoose;

const blogAuthorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    avatar: { type: mediaReferenceSchema, default: undefined },
    jobTitle: { type: String, trim: true, maxlength: 160 },
    shortBio: { type: String, trim: true, maxlength: 360 },
    fullBio: { type: String, trim: true, maxlength: 5000 },
    expertise: { type: [String], default: [] },
    socialLinks: { type: socialLinksSchema, default: undefined },
    active: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

blogAuthorSchema.index({ slug: 1 }, { unique: true });
blogAuthorSchema.index({ name: "text", jobTitle: "text", shortBio: "text", expertise: "text" });

export type BlogAuthorDocument = InferSchemaType<typeof blogAuthorSchema> & { _id: Types.ObjectId };

export const BlogAuthorModel =
  (models.BlogAuthor as Model<BlogAuthorDocument> | undefined) ??
  model<BlogAuthorDocument>("BlogAuthor", blogAuthorSchema);
