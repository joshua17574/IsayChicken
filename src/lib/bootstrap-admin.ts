import { timingSafeEqual } from "node:crypto";

import bcrypt from "bcryptjs";

import { dbConnect } from "@/lib/mongodb";
import { BCRYPT_ROUNDS } from "@/lib/password-policy";
import Branch from "@/models/Branch";
import User from "@/models/User";

const DEFAULT_BRANCH_ID = "main";

function constantTimeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return timingSafeEqual(aBuf, bBuf);
}

/**
 * If `BOOTSTRAP_ADMIN_USERNAME` and `BOOTSTRAP_ADMIN_PASSWORD` are set in the
 * environment and the submitted credentials match those exactly, ensure that
 * admin user exists in the database before the normal login flow runs.
 *
 * Behavior:
 * - Returns early if either env var is unset, or the submitted credentials do
 *   not match the env values exactly.
 * - Only inserts the user when no user with that username exists yet. An
 *   existing user is never modified, so changing the env value after the
 *   account exists will not silently reset its password or role.
 *
 * Intended for production deployments where `npm run seed` cannot be run
 * against the live database. Setting the env vars in the host provider (e.g.
 * Vercel) and redeploying is enough to recover admin access.
 */
export async function ensureBootstrapAdmin(
  submittedUsername: string,
  submittedPassword: string,
): Promise<void> {
  const envUsername = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
  const envPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!envUsername || !envPassword) return;
  if (!constantTimeEqual(submittedUsername, envUsername)) return;
  if (!constantTimeEqual(submittedPassword, envPassword)) return;

  await dbConnect();
  const existing = await User.findOne({ username: envUsername });
  if (existing) return;

  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Admin";
  const branchId =
    process.env.BOOTSTRAP_ADMIN_BRANCH_ID?.trim() || DEFAULT_BRANCH_ID;

  await Branch.updateOne(
    { branchId },
    { $setOnInsert: { branchId, name: "Main Branch", active: true } },
    { upsert: true },
  );

  const passwordHash = await bcrypt.hash(envPassword, BCRYPT_ROUNDS);
  await User.create({
    name,
    username: envUsername,
    passwordHash,
    role: "admin",
    active: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    forcePasswordChange: false,
    passwordChangeRequired: false,
    passwordChangedAt: new Date(),
    branchId,
  });
}
