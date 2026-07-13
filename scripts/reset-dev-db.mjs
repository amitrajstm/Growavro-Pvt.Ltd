import mongoose from "mongoose";

const { MONGODB_URI, MONGODB_DB_NAME = "growavro", NODE_ENV, ALLOW_DB_RESET } = process.env;

if (!MONGODB_URI) throw new Error("MONGODB_URI is required.");
if (NODE_ENV === "production") throw new Error("Refusing to reset production data.");
if (ALLOW_DB_RESET !== "true")
  throw new Error("Set ALLOW_DB_RESET=true to reset development data.");

await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME });
await mongoose.connection.dropDatabase();
console.log("Development database reset.");
await mongoose.disconnect();
