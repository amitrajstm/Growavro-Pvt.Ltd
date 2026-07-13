import mongoose from "mongoose";
import { getServerEnv, redactMongoUri } from "@/server/config/env";

type CachedMongoose = {
  promise?: Promise<typeof mongoose>;
  connection?: typeof mongoose;
};

declare global {
  var __growavroMongoose: CachedMongoose | undefined;
}

function cache(): CachedMongoose {
  globalThis.__growavroMongoose ??= {};
  return globalThis.__growavroMongoose;
}

export async function connectMongo(): Promise<typeof mongoose> {
  const cached = cache();
  if (cached.connection?.connection.readyState === 1) return cached.connection;
  if (cached.promise) return cached.promise;

  const env = getServerEnv({ requireDatabase: true });
  cached.promise = mongoose
    .connect(env.mongodbUri!, {
      dbName: env.mongodbDbName,
      serverSelectionTimeoutMS: 10_000,
    })
    .then((connection) => {
      cached.connection = connection;
      return connection;
    })
    .catch((error) => {
      cached.promise = undefined;
      console.error(
        `MongoDB connection failed for ${redactMongoUri(env.mongodbUri)}: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
      throw error;
    });

  return cached.promise;
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}
