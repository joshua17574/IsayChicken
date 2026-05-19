import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll } from "vitest";

/**
 * Boots a single in-process Mongo via `mongodb-memory-server` for the test
 * suite and wires `mongoose` to it. Each test gets a clean slate via
 * `afterEach` — every collection is dropped between tests so suites are
 * isolated without paying the cost of stopping/starting `mongod` per test.
 *
 * Tests are expected to also mock `@/lib/mongodb` so that `dbConnect()`
 * resolves to this already-connected mongoose instance instead of trying to
 * dial whatever `MONGODB_URI` happens to be in the environment.
 */
export function setupMongoMemory(): void {
  let server: MongoMemoryServer | null = null;

  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    process.env.MONGODB_URI = server.getUri();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(server.getUri(), {
        serverSelectionTimeoutMS: 5000,
      });
    }
  }, 120_000);

  afterEach(async () => {
    if (mongoose.connection.readyState !== 1) return;
    const collections = await mongoose.connection.db?.collections();
    if (!collections) return;
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (server) await server.stop();
  }, 60_000);
}
