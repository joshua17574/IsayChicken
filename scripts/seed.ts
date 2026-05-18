import "dotenv/config";
import { randomBytes } from "node:crypto";
import { config as loadDotenv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

loadDotenv({ path: ".env.local" });

import Branch from "../src/models/Branch";
import Settings from "../src/models/Settings";
import User from "../src/models/User";
import { BCRYPT_ROUNDS } from "../src/lib/password-policy";

type SeedUserConfig = {
  role: "admin" | "manager" | "cashier" | "kitchen";
  name: string;
  username: string;
  passwordEnv: string;
  password: string;
  generated: boolean;
};

function generatedPassword() {
  return randomBytes(18).toString("base64url");
}

function seedPassword(envName: string, label: string) {
  const configured = process.env[envName];
  if (configured) return { password: configured, generated: false };
  if (process.env.NODE_ENV === "production") {
    throw new Error(`${envName} is required when seeding ${label} in production.`);
  }
  return { password: generatedPassword(), generated: true };
}

function seedUserConfig({
  role,
  defaultName,
  defaultUsername,
}: {
  role: SeedUserConfig["role"];
  defaultName: string;
  defaultUsername: string;
}): SeedUserConfig {
  const prefix = `SEED_${role.toUpperCase()}`;
  const password = seedPassword(`${prefix}_PASSWORD`, role);
  return {
    role,
    name: process.env[`${prefix}_NAME`] || defaultName,
    username: (
      process.env[`${prefix}_USERNAME`] ||
      process.env[`${prefix}_EMAIL`] ||
      defaultUsername
    ).toLowerCase(),
    passwordEnv: `${prefix}_PASSWORD`,
    ...password,
  };
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error(
      "MONGODB_URI is required. Copy .env.example to .env.local and set the value.",
    );
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const branchId = process.env.SEED_BRANCH_ID || "main";
  await Branch.updateOne(
    { branchId },
    { $setOnInsert: { branchId, name: process.env.SEED_BRANCH_NAME || "Main Branch", active: true } },
    { upsert: true },
  );

  if (!(await Settings.findOne())) {
    await Settings.create({});
    console.log("Created default settings");
  }

  const seedUsers = [
    seedUserConfig({ role: "admin", defaultName: "Admin", defaultUsername: "isay" }),
    seedUserConfig({ role: "manager", defaultName: "Manager Mia", defaultUsername: "manager" }),
    seedUserConfig({ role: "cashier", defaultName: "Cashier Pam", defaultUsername: "cashier" }),
    seedUserConfig({ role: "kitchen", defaultName: "Kitchen Karl", defaultUsername: "kitchen" }),
  ];
  const createdUsers: SeedUserConfig[] = [];

  for (const seedUser of seedUsers) {
    const existing = await User.findOne({ username: seedUser.username });
    if (existing) {
      console.log(`${seedUser.role} user already exists: ${seedUser.username}`);
      continue;
    }

    await User.create({
      name: seedUser.name,
      username: seedUser.username,
      passwordHash: await bcrypt.hash(seedUser.password, BCRYPT_ROUNDS),
      role: seedUser.role,
      active: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      forcePasswordChange: false,
      passwordChangeRequired: false,
      passwordChangedAt: new Date(),
      branchId,
    });
    createdUsers.push(seedUser);
    console.log(`Created ${seedUser.role}: ${seedUser.username}`);
  }

  if (createdUsers.length) {
    console.log("\nSeed credentials created. Store generated passwords now; they are not recoverable.");
    for (const user of createdUsers) {
      const password = user.generated ? user.password : `[from ${user.passwordEnv}]`;
      console.log(`${user.role}: ${user.username} / ${password}`);
    }
    console.log("");
  }

  await mongoose.disconnect();
  console.log("Done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
