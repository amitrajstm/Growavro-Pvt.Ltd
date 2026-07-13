import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const {
  MONGODB_URI,
  MONGODB_DB_NAME = "growavro",
  ADMIN_SEED_NAME = "Growavro Admin",
  ADMIN_SEED_EMAIL,
  ADMIN_SEED_PASSWORD,
  NODE_ENV,
} = process.env;

if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
if (!ADMIN_SEED_EMAIL) throw new Error("ADMIN_SEED_EMAIL is required.");
if (!ADMIN_SEED_PASSWORD || ADMIN_SEED_PASSWORD.length < 10) {
  throw new Error("ADMIN_SEED_PASSWORD must be at least 10 characters.");
}
if (NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_ADMIN_SEED !== "true") {
  throw new Error("Refusing production admin seed without ALLOW_PRODUCTION_ADMIN_SEED=true.");
}

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });

const userSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    emailNormalized: { type: String, unique: true },
    passwordHash: String,
    role: String,
    authProviders: [String],
    emailVerified: Boolean,
    status: String,
  },
  { timestamps: true },
);

const User = mongoose.models.User ?? mongoose.model("User", userSchema);
const emailNormalized = ADMIN_SEED_EMAIL.trim().toLowerCase();
const existing = await User.findOne({ emailNormalized });

if (existing) {
  if (existing.role !== "admin") {
    throw new Error("A non-admin user already exists with ADMIN_SEED_EMAIL.");
  }
  console.log("Admin user already exists; no changes made.");
} else {
  await User.create({
    name: ADMIN_SEED_NAME,
    email: ADMIN_SEED_EMAIL.trim(),
    emailNormalized,
    passwordHash: await bcrypt.hash(ADMIN_SEED_PASSWORD, 12),
    role: "admin",
    authProviders: ["local"],
    emailVerified: true,
    status: "active",
  });
  console.log("Admin user created.");
}

await mongoose.disconnect();
