import mongoose, { type Mongoose } from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 5000;

function serverSelectionTimeoutMs() {
  const configured = Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_SERVER_SELECTION_TIMEOUT_MS;
}

type GlobalWithMongoose = typeof globalThis & {
  _mongooseCache?: {
    conn: Mongoose | null;
    promise: Promise<Mongoose> | null;
  };
};

const globalWithMongoose = globalThis as GlobalWithMongoose;

const cached =
  globalWithMongoose._mongooseCache ??
  (globalWithMongoose._mongooseCache = { conn: null, promise: null });

export async function dbConnect(): Promise<Mongoose> {
  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is not defined. Add it to your .env.local file (see .env.example).",
    );
  }

  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        serverSelectionTimeoutMS: serverSelectionTimeoutMs(),
      })
      .catch((error) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export async function isDbConfigured(): Promise<boolean> {
  return Boolean(process.env.MONGODB_URI);
}

export async function isDbAvailable(): Promise<boolean> {
  if (!MONGODB_URI) return false;
  try {
    await dbConnect();
    return true;
  } catch {
    return false;
  }
}
