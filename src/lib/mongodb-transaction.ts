import mongoose, { type ClientSession } from "mongoose";

import { dbConnect } from "@/lib/mongodb";

export type OptionalClientSession = ClientSession | null;

let transactionSupport: boolean | null = null;

export function sessionOptions(session: OptionalClientSession) {
  return session ? { session } : undefined;
}

async function supportsTransactions(): Promise<boolean> {
  if (transactionSupport !== null) return transactionSupport;
  await dbConnect();
  try {
    const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
    transactionSupport = Boolean(
      hello?.setName || hello?.msg === "isdbgrid",
    );
  } catch {
    transactionSupport = false;
  }
  return transactionSupport;
}

export async function withOptionalTransaction<T>(
  work: (session: OptionalClientSession) => Promise<T>,
): Promise<T> {
  if (!(await supportsTransactions())) {
    return work(null);
  }

  const session = await mongoose.startSession();
  let result: T | undefined;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
  } finally {
    await session.endSession();
  }
  return result as T;
}
