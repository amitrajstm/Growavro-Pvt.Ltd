import mongoose from "mongoose";

const { MONGODB_URI, MONGODB_DB_NAME = "growavro", NODE_ENV } = process.env;

if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
if (NODE_ENV === "production") {
  throw new Error("Refusing to seed demo content in production.");
}

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });

const serviceSchema = new mongoose.Schema(
  {
    title: String,
    slug: { type: String, unique: true },
    shortDescription: String,
    fullDescription: String,
    category: String,
    icon: String,
    deliverables: [String],
    benefits: [String],
    processSteps: [String],
    technologies: [String],
    industries: [String],
    faqs: [{ q: String, a: String }],
    relatedServices: [mongoose.Schema.Types.ObjectId],
    seoTitle: String,
    seoDescription: String,
    featured: Boolean,
    published: Boolean,
    displayOrder: Number,
  },
  { timestamps: true },
);

const projectSchema = new mongoose.Schema(
  {
    title: String,
    slug: { type: String, unique: true },
    clientName: String,
    clientCompany: String,
    clientCountry: String,
    industry: String,
    services: [String],
    technologies: [String],
    summary: String,
    description: String,
    challenge: String,
    solution: String,
    features: [String],
    results: [{ label: String, value: String }],
    startDate: Date,
    expectedDeliveryDate: Date,
    status: String,
    progress: Number,
    images: [String],
    liveUrl: String,
    seoTitle: String,
    seoDescription: String,
    featured: Boolean,
    published: Boolean,
  },
  { timestamps: true },
);

const deliverySchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, unique: true },
    overallProgress: Number,
    milestones: [mongoose.Schema.Types.Mixed],
    revisionRequests: [mongoose.Schema.Types.Mixed],
    readyForReview: Boolean,
    files: [mongoose.Schema.Types.Mixed],
  },
  { timestamps: true },
);

const Service = mongoose.models.Service ?? mongoose.model("Service", serviceSchema);
const Project = mongoose.models.Project ?? mongoose.model("Project", projectSchema);
const Delivery = mongoose.models.Delivery ?? mongoose.model("Delivery", deliverySchema);

await Service.updateOne(
  { slug: "website-development" },
  {
    $setOnInsert: {
      title: "Website Development",
      slug: "website-development",
      shortDescription: "High-performance websites for growth-focused brands.",
      fullDescription: "Demo service seeded for local development.",
      category: "Development",
      icon: "Sparkles",
      deliverables: ["Discovery", "Design", "Development", "Launch"],
      benefits: ["Fast, accessible, SEO-ready websites"],
      processSteps: ["Plan", "Build", "Launch"],
      technologies: ["React", "TanStack Start", "Tailwind CSS"],
      industries: ["SaaS", "Ecommerce"],
      faqs: [],
      relatedServices: [],
      seoTitle: "Website Development — Growavro",
      seoDescription: "High-performance website development by Growavro.",
      featured: true,
      published: true,
      displayOrder: 0,
    },
  },
  { upsert: true },
);

const project = await Project.findOneAndUpdate(
  { slug: "demo-growth-platform" },
  {
    $setOnInsert: {
      title: "Demo Growth Platform",
      slug: "demo-growth-platform",
      clientName: "Demo Client",
      clientCompany: "Demo Co",
      clientCountry: "India",
      industry: "SaaS",
      services: ["Website Development"],
      technologies: ["React", "MongoDB"],
      summary: "Demo project seeded for local development.",
      description: "A local development project record.",
      challenge: "Need a realistic admin workflow.",
      solution: "Seed stable MongoDB demo content.",
      features: ["Admin CRUD", "Delivery tracking"],
      results: [{ label: "Progress", value: "65%" }],
      startDate: new Date(),
      expectedDeliveryDate: new Date(Date.now() + 30 * 86400000),
      status: "development",
      progress: 65,
      images: [],
      liveUrl: "https://example.com",
      seoTitle: "Demo Growth Platform — Growavro",
      seoDescription: "Demo case study for local development.",
      featured: true,
      published: true,
    },
  },
  { upsert: true, new: true },
);

await Delivery.updateOne(
  { projectId: project._id },
  {
    $setOnInsert: {
      projectId: project._id,
      overallProgress: 65,
      milestones: [],
      revisionRequests: [],
      readyForReview: false,
      files: [],
    },
  },
  { upsert: true },
);

console.log("Demo content seed complete.");
await mongoose.disconnect();
