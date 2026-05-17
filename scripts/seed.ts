import "dotenv/config";
import { randomBytes } from "node:crypto";
import { config as loadDotenv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

loadDotenv({ path: ".env.local" });

import Branch from "../src/models/Branch";
import Category from "../src/models/Category";
import Product from "../src/models/Product";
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

  const defaultCategories = [
    "Fried Chicken",
    "Rice Meals",
    "Burgers",
    "Snacks",
    "Drinks",
    "Add-ons",
    "Combos",
  ];

  for (const name of defaultCategories) {
    await Category.updateOne(
      { name },
      { $setOnInsert: { name, active: true } },
      { upsert: true },
    );
  }
  console.log(`Seeded ${defaultCategories.length} categories`);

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

  const products = [
    { name: "1pc Fried Chicken with Rice", category: "Rice Meals", price: 99, cost: 55, stock: 50, description: "Crispy chicken, rice, and gravy." },
    { name: "2pc Fried Chicken with Rice", category: "Rice Meals", price: 179, cost: 95, stock: 35, description: "Two crispy chicken pieces, rice, gravy." },
    { name: "Chicken Bucket (6pc)", category: "Fried Chicken", price: 499, cost: 280, stock: 15, description: "A bucket of 6 crispy chicken pieces." },
    { name: "Spicy Fried Chicken", category: "Fried Chicken", price: 119, cost: 65, stock: 30, description: "Hot and spicy chicken piece." },
    { name: "Regular Fries", category: "Snacks", price: 49, cost: 18, stock: 60, description: "Crispy golden fries." },
    { name: "Large Fries", category: "Snacks", price: 79, cost: 30, stock: 40, description: "Family-sized crispy fries." },
    { name: "Chicken Burger", category: "Burgers", price: 89, cost: 45, stock: 25, description: "Crispy chicken patty with sauce." },
    { name: "Rice", category: "Add-ons", price: 25, cost: 8, stock: 80, description: "Steamed rice." },
    { name: "Gravy", category: "Add-ons", price: 15, cost: 4, stock: 100, description: "Signature savory gravy." },
    { name: "Soft Drink", category: "Drinks", price: 39, cost: 15, stock: 70, description: "Ice-cold soft drink." },
    { name: "Iced Tea", category: "Drinks", price: 35, cost: 12, stock: 60, description: "House-brewed iced tea." },
    { name: "Combo Meal A", category: "Combos", price: 149, cost: 78, stock: 25, description: "1pc Chicken + Rice + Drink" },
    { name: "Combo Meal B", category: "Combos", price: 199, cost: 100, stock: 20, description: "2pc Chicken + Rice + Drink" },
    { name: "Family Meal", category: "Combos", price: 599, cost: 320, stock: 8, description: "Bucket + 4 rice + Drinks. Feeds 4." },
  ];

  for (const p of products) {
    await Product.updateOne(
      { name: p.name, branchId },
      { $setOnInsert: { ...p, lowStockAlert: 10, available: true, imageUrl: "", branchId } },
      { upsert: true },
    );
  }
  console.log(`Seeded ${products.length} products`);

  await mongoose.disconnect();
  console.log("Done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
