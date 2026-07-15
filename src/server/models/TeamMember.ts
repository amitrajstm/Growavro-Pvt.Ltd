import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import { mediaReferenceSchema, socialLinksSchema } from "./ContentShared";

const { Schema, model, models } = mongoose;

const teamMemberSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    role: { type: String, required: true, trim: true, maxlength: 160 },
    department: { type: String, trim: true, maxlength: 120 },
    photo: { type: mediaReferenceSchema, default: undefined },
    shortBio: { type: String, required: true, trim: true, maxlength: 480 },
    fullBio: { type: String, trim: true, maxlength: 5000 },
    skills: { type: [String], default: [] },
    socialLinks: { type: socialLinksSchema, default: undefined },
    active: { type: Boolean, default: false, index: true },
    featured: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, min: 0, default: 0 },
    seedSource: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

teamMemberSchema.index({ slug: 1 }, { unique: true });
teamMemberSchema.index({ department: 1, active: 1, displayOrder: 1 });
teamMemberSchema.index({ name: "text", role: "text", department: "text", shortBio: "text" });

export type TeamMemberDocument = InferSchemaType<typeof teamMemberSchema> & {
  _id: Types.ObjectId;
};

export const TeamMemberModel =
  (models.TeamMember as Model<TeamMemberDocument> | undefined) ??
  model<TeamMemberDocument>("TeamMember", teamMemberSchema);
