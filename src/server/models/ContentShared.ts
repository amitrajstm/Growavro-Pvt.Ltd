import mongoose from "mongoose";

const { Schema } = mongoose;

export const mediaReferenceSchema = new Schema(
  {
    mediaId: { type: Schema.Types.ObjectId, ref: "MediaAsset" },
    url: { type: String, trim: true },
    altText: { type: String, trim: true, maxlength: 220 },
    caption: { type: String, trim: true, maxlength: 320 },
  },
  { _id: false },
);

export const seoSchema = new Schema(
  {
    title: { type: String, trim: true, maxlength: 70 },
    description: { type: String, trim: true, maxlength: 170 },
    canonicalOverride: { type: String, trim: true },
    ogTitle: { type: String, trim: true, maxlength: 90 },
    ogDescription: { type: String, trim: true, maxlength: 220 },
    ogImage: { type: mediaReferenceSchema, default: undefined },
  },
  { _id: false },
);

export const socialLinksSchema = new Schema(
  {
    linkedin: { type: String, trim: true },
    github: { type: String, trim: true },
    x: { type: String, trim: true },
    website: { type: String, trim: true },
  },
  { _id: false },
);

export const richContentBlockSchema = new Schema(
  {
    id: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        "paragraph",
        "h2",
        "h3",
        "bulleted-list",
        "numbered-list",
        "blockquote",
        "image",
        "code",
        "separator",
        "callout",
        "direct-answer",
        "key-takeaway",
        "faq",
      ],
    },
    text: { type: String, trim: true, maxlength: 12000 },
    items: { type: [String], default: [] },
    language: { type: String, trim: true, maxlength: 40 },
    href: { type: String, trim: true },
    media: { type: mediaReferenceSchema, default: undefined },
    question: { type: String, trim: true, maxlength: 300 },
    answer: { type: String, trim: true, maxlength: 3000 },
  },
  { _id: false },
);

export const faqSchema = new Schema(
  {
    q: { type: String, required: true, trim: true, maxlength: 300 },
    a: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { _id: false },
);
