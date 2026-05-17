/* eslint-disable no-console */
/**
 * One-off cleanup script: delete every user EXCEPT the bootstrap admin.
 *
 * Usage:
 *   MONGODB_URI=... BOOTSTRAP_ADMIN_USERNAME=isay pnpm tsx scripts/cleanup-users.ts
 *
 * Flags:
 *   --dry-run   List who would be deleted but do not delete.
 *   --yes       Skip the interactive confirmation (required for non-TTY runs).
 *
 * Safety:
 *   - Refuses to run if BOOTSTRAP_ADMIN_USERNAME is unset.
 *   - Refuses to run if the bootstrap admin user does not exist in the DB.
 *   - Logs every user that will be (or was) removed.
 */
import "dotenv/config";

import mongoose from "mongoose";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import User from "../src/models/User";

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const skipConfirm = args.has("--yes");

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("MONGODB_URI is required");
    process.exit(1);
  }

  const keepUsername = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
  if (!keepUsername) {
    console.error(
      "BOOTSTRAP_ADMIN_USERNAME is required so the bootstrap admin is preserved",
    );
    process.exit(1);
  }

  await mongoose.connect(mongoUri);

  const bootstrap = await User.findOne({ username: keepUsername }).lean();
  if (!bootstrap) {
    console.error(
      `Bootstrap admin "${keepUsername}" does not exist; refusing to delete every user.`,
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  const victims = await User.find(
    { username: { $ne: keepUsername } },
    { username: 1, name: 1, role: 1, active: 1 },
  ).lean();

  console.log(`Bootstrap admin to KEEP: ${bootstrap.username} (${bootstrap.role})`);
  console.log(`Users to DELETE (${victims.length}):`);
  for (const v of victims) {
    console.log(`  - ${v.username}  role=${v.role}  active=${v.active}  name=${v.name}`);
  }

  if (victims.length === 0) {
    console.log("Nothing to delete.");
    await mongoose.disconnect();
    return;
  }

  if (dryRun) {
    console.log("--dry-run set, exiting without deleting.");
    await mongoose.disconnect();
    return;
  }

  if (!skipConfirm) {
    const rl = readline.createInterface({ input, output });
    const answer = await rl.question(
      `\nType "DELETE ${victims.length}" to confirm: `,
    );
    rl.close();
    if (answer.trim() !== `DELETE ${victims.length}`) {
      console.error("Confirmation did not match, aborting.");
      await mongoose.disconnect();
      process.exit(1);
    }
  }

  const result = await User.deleteMany({ username: { $ne: keepUsername } });
  console.log(`Deleted ${result.deletedCount} user(s).`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
