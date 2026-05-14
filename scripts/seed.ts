import "dotenv/config";
import { config as loadDotenv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

loadDotenv({ path: ".env.local" });

import Category from "../src/models/Category";
import Product from "../src/models/Product";
import Settings from "../src/models/Settings";
import User from "../src/models/User";
import { DEFAULT_CATEGORIES } from "../src/lib/constants";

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

  // Settings
  if (!(await Settings.findOne())) {
    await Settings.create({});
    console.log("Created default settings");
  }

  // Categories
  for (const name of DEFAULT_CATEGORIES) {
    await Category.updateOne(
      { name },
      { $setOnInsert: { name, active: true } },
      { upsert: true },
    );
  }
  console.log(`Seeded ${DEFAULT_CATEGORIES.length} categories`);

  // Admin user
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@isaychicken.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "admin123";
  const name = process.env.SEED_ADMIN_NAME || "Admin";
  const existing = await User.findOne({ email });
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({
      name,
      email,
      passwordHash,
      role: "admin",
      active: true,
    });
    console.log(`Created admin user: ${email} / ${password}`);
  } else {
    console.log(`Admin user already exists: ${email}`);
  }

  // Sample employees
  const sampleStaff = [
    { name: "Cashier Pam", email: "cashier@isaychicken.com", role: "cashier" },
    { name: "Manager Mia", email: "manager@isaychicken.com", role: "manager" },
    { name: "Kitchen Karl", email: "kitchen@isaychicken.com", role: "kitchen" },
  ] as const;
  for (const s of sampleStaff) {
    const e = s.email.toLowerCase();
    if (!(await User.findOne({ email: e }))) {
      await User.create({
        name: s.name,
        email: e,
        passwordHash: await bcrypt.hash("password123", 10),
        role: s.role,
        active: true,
      });
      console.log(`Created ${s.role}: ${e} / password123`);
    }
  }

  // Products
  const products = [
    {
      name: "1pc Fried Chicken with Rice",
      category: "Rice Meals",
      price: 99,
      cost: 55,
      stock: 50,
      description: "Crispy chicken, rice, and gravy.",
    },
    {
      name: "2pc Fried Chicken with Rice",
      category: "Rice Meals",
      price: 179,
      cost: 95,
      stock: 35,
      description: "Two crispy chicken pieces, rice, gravy.",
    },
    {
      name: "Chicken Bucket (6pc)",
      category: "Fried Chicken",
      price: 499,
      cost: 280,
      stock: 15,
      description: "A bucket of 6 crispy chicken pieces.",
    },
    {
      name: "Spicy Fried Chicken",
      category: "Fried Chicken",
      price: 119,
      cost: 65,
      stock: 30,
      description: "Hot and spicy chicken piece.",
    },
    {
      name: "Regular Fries",
      category: "Snacks",
      price: 49,
      cost: 18,
      stock: 60,
      description: "Crispy golden fries.",
    },
    {
      name: "Large Fries",
      category: "Snacks",
      price: 79,
      cost: 30,
      stock: 40,
      description: "Family-sized crispy fries.",
    },
    {
      name: "Chicken Burger",
      category: "Burgers",
      price: 89,
      cost: 45,
      stock: 25,
      description: "Crispy chicken patty with sauce.",
    },
    {
      name: "Rice",
      category: "Add-ons",
      price: 25,
      cost: 8,
      stock: 80,
      description: "Steamed rice.",
    },
    {
      name: "Gravy",
      category: "Add-ons",
      price: 15,
      cost: 4,
      stock: 100,
      description: "Signature savory gravy.",
    },
    {
      name: "Soft Drink",
      category: "Drinks",
      price: 39,
      cost: 15,
      stock: 70,
      description: "Ice-cold soft drink.",
    },
    {
      name: "Iced Tea",
      category: "Drinks",
      price: 35,
      cost: 12,
      stock: 60,
      description: "House-brewed iced tea.",
    },
    {
      name: "Combo Meal A",
      category: "Combos",
      price: 149,
      cost: 78,
      stock: 25,
      description: "1pc Chicken + Rice + Drink",
    },
    {
      name: "Combo Meal B",
      category: "Combos",
      price: 199,
      cost: 100,
      stock: 20,
      description: "2pc Chicken + Rice + Drink",
    },
    {
      name: "Family Meal",
      category: "Combos",
      price: 599,
      cost: 320,
      stock: 8,
      description: "Bucket + 4 rice + Drinks. Feeds 4.",
    },
  ];

  for (const p of products) {
    await Product.updateOne(
      { name: p.name },
      {
        $setOnInsert: {
          ...p,
          lowStockAlert: 10,
          available: true,
          imageUrl: "",
        },
      },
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
