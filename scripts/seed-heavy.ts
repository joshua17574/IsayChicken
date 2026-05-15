import "dotenv/config";
import { config as loadDotenv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

loadDotenv({ path: ".env.local" });

import Category from "../src/models/Category";
import Customer from "../src/models/Customer";
import InventoryLog from "../src/models/InventoryLog";
import Order from "../src/models/Order";
import Payment from "../src/models/Payment";
import Product from "../src/models/Product";
import Settings from "../src/models/Settings";
import User from "../src/models/User";
import {
  DEFAULT_CATEGORIES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
} from "../src/lib/constants";

const NUM_PRODUCTS = parseInt(process.env.SEED_PRODUCTS || "1000", 10);
const NUM_ORDERS = parseInt(process.env.SEED_ORDERS || "1000", 10);
const NUM_CUSTOMERS = parseInt(process.env.SEED_CUSTOMERS || "200", 10);

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const ADJ = [
  "Crispy",
  "Spicy",
  "Honey",
  "Garlic",
  "Sweet",
  "Smoky",
  "Buttered",
  "Cheesy",
  "Korean",
  "Original",
  "Hot",
  "Mild",
  "Buffalo",
  "BBQ",
  "Lemon",
  "Pepper",
  "Salted",
  "Roasted",
  "Grilled",
  "Fried",
];
const NOUN = [
  "Chicken",
  "Wings",
  "Drumstick",
  "Thigh",
  "Tenders",
  "Fillet",
  "Burger",
  "Sandwich",
  "Wrap",
  "Rice Bowl",
  "Noodles",
  "Fries",
  "Combo",
  "Bucket",
  "Platter",
  "Meal",
  "Salad",
  "Soup",
  "Snack",
  "Strips",
];
const SIZE = [
  "Solo",
  "Regular",
  "Large",
  "Family",
  "Mini",
  "Jumbo",
  "Party",
  "1pc",
  "2pc",
  "3pc",
  "6pc",
  "8pc",
  "10pc",
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // Settings
  if (!(await Settings.findOne())) {
    await Settings.create({});
  }

  // Categories
  const catOps = DEFAULT_CATEGORIES.map((name) => ({
    updateOne: {
      filter: { name },
      update: { $setOnInsert: { name, active: true } },
      upsert: true,
    },
  }));
  await Category.bulkWrite(catOps);

  // Users
  const users = [
    {
      name: process.env.SEED_ADMIN_NAME || "Admin",
      email: (process.env.SEED_ADMIN_EMAIL || "admin@isaychicken.com").toLowerCase(),
      password: process.env.SEED_ADMIN_PASSWORD || "admin123",
      role: "admin" as const,
    },
    { name: "Manager Mia", email: "manager@isaychicken.com", password: "password123", role: "manager" as const },
    { name: "Cashier Pam", email: "cashier@isaychicken.com", password: "password123", role: "cashier" as const },
    { name: "Kitchen Karl", email: "kitchen@isaychicken.com", password: "password123", role: "kitchen" as const },
  ];
  const userIds: Record<string, mongoose.Types.ObjectId> = {};
  for (const u of users) {
    let doc = await User.findOne({ email: u.email });
    if (!doc) {
      doc = await User.create({
        name: u.name,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
        role: u.role,
        active: true,
      });
    }
    userIds[u.role] = doc._id as unknown as mongoose.Types.ObjectId;
  }
  console.log(`Users ready: ${Object.keys(userIds).join(", ")}`);

  // ---- Products: clear + bulk insert ----
  console.log(`Wiping existing products / orders / payments / inventory logs / customers...`);
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Payment.deleteMany({}),
    InventoryLog.deleteMany({}),
    Customer.deleteMany({}),
  ]);

  console.log(`Generating ${NUM_PRODUCTS} products...`);
  const productDocs: any[] = [];
  const seenNames = new Set<string>();
  let n = 0;
  while (productDocs.length < NUM_PRODUCTS) {
    n++;
    const name = `${pick(ADJ)} ${pick(NOUN)} ${pick(SIZE)} #${n}`;
    if (seenNames.has(name)) continue;
    seenNames.add(name);
    const cost = randInt(15, 320);
    const price = cost + randInt(20, 200);
    productDocs.push({
      name,
      category: pick(DEFAULT_CATEGORIES),
      price,
      cost,
      stock: randInt(0, 200),
      lowStockAlert: 10,
      available: Math.random() > 0.05,
      description: `Auto-generated product #${n} for stress testing.`,
      imageUrl: "",
    });
  }
  // Insert in chunks
  const chunkSize = 500;
  for (let i = 0; i < productDocs.length; i += chunkSize) {
    await Product.insertMany(productDocs.slice(i, i + chunkSize), {
      ordered: false,
    });
  }
  const productsInDb = await Product.find().select("_id name price cost stock category").lean();
  console.log(`Inserted ${productsInDb.length} products`);

  // ---- Customers ----
  console.log(`Generating ${NUM_CUSTOMERS} customers...`);
  const customerDocs: any[] = [];
  for (let i = 1; i <= NUM_CUSTOMERS; i++) {
    customerDocs.push({
      name: `Customer ${i}`,
      phone: `+6391700${String(10000 + i).padStart(5, "0")}`,
      address: `${i} Sample Street, Manila`,
      notes: i % 7 === 0 ? "VIP" : "",
      totalOrders: 0,
      totalSpent: 0,
    });
  }
  await Customer.insertMany(customerDocs);
  const customers = await Customer.find().select("_id name").lean();
  console.log(`Inserted ${customers.length} customers`);

  // ---- Orders ----
  console.log(`Generating ${NUM_ORDERS} orders...`);
  const orderDocs: any[] = [];
  const inventoryUpdates = new Map<string, { product: any; soldQty: number }>();
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  for (let i = 1; i <= NUM_ORDERS; i++) {
    // Spread orders across last 30 days
    const daysAgo = Math.random() * 30;
    const created = new Date(now - daysAgo * dayMs);
    const numItems = randInt(1, 5);
    const items: any[] = [];
    let subtotal = 0;
    for (let j = 0; j < numItems; j++) {
      const p = productsInDb[randInt(0, productsInDb.length - 1)];
      const qty = randInt(1, 4);
      const lineSubtotal = p.price * qty;
      items.push({
        productId: p._id,
        name: p.name,
        price: p.price,
        cost: p.cost,
        quantity: qty,
        note: "",
        discount: 0,
        subtotal: lineSubtotal,
      });
      subtotal += lineSubtotal;
      const k = String(p._id);
      const cur = inventoryUpdates.get(k) ?? { product: p, soldQty: 0 };
      cur.soldQty += qty;
      inventoryUpdates.set(k, cur);
    }
    const discount = Math.random() < 0.15 ? randInt(5, 50) : 0;
    const taxPercent = 12;
    const taxable = Math.max(0, subtotal - discount);
    const tax = +(taxable * (taxPercent / 100)).toFixed(2);
    const total = +(taxable + tax).toFixed(2);

    const status = pick(ORDER_STATUSES);
    const orderType = pick(ORDER_TYPES);
    const paymentMethod = pick(PAYMENT_METHODS);
    const isPaid = status === "completed" || (status !== "cancelled" && Math.random() < 0.7);
    const amountReceived = isPaid ? total + (paymentMethod === "cash" ? randInt(0, 100) : 0) : 0;
    const change = isPaid ? Math.max(0, +(amountReceived - total).toFixed(2)) : 0;

    const useCustomer = Math.random() < 0.4;
    const customer = useCustomer
      ? customers[randInt(0, customers.length - 1)]
      : null;

    const yy = String(created.getFullYear()).slice(-2);
    const mm = String(created.getMonth() + 1).padStart(2, "0");
    const dd = String(created.getDate()).padStart(2, "0");
    const orderNumber = `ISF-${yy}${mm}${dd}-${String(i).padStart(5, "0")}`;

    orderDocs.push({
      orderNumber,
      items,
      customerName: customer?.name ?? "",
      customerId: customer?._id ?? null,
      tableNumber: orderType === "dine-in" ? `T${randInt(1, 20)}` : "",
      orderType,
      status,
      paymentStatus: isPaid ? "paid" : "unpaid",
      paymentMethod: isPaid ? paymentMethod : undefined,
      splitPayments: [],
      amountReceived,
      change,
      subtotal,
      discount,
      tax,
      taxPercent,
      total,
      cashierId: userIds["cashier"],
      cashierName: "Cashier Pam",
      notes: "",
      createdAt: created,
      updatedAt: created,
    });
  }

  // Insert orders in chunks
  for (let i = 0; i < orderDocs.length; i += chunkSize) {
    await Order.insertMany(orderDocs.slice(i, i + chunkSize), {
      ordered: false,
    });
  }
  console.log(`Inserted ${orderDocs.length} orders`);

  // Apply stock decrement based on aggregate sold qty
  console.log(`Updating product stocks based on simulated sales...`);
  const stockOps = [];
  for (const [pid, info] of inventoryUpdates.entries()) {
    stockOps.push({
      updateOne: {
        filter: { _id: pid },
        update: { $inc: { stock: -info.soldQty } },
      },
    });
  }
  for (let i = 0; i < stockOps.length; i += 1000) {
    await Product.bulkWrite(stockOps.slice(i, i + 1000));
  }
  // Clamp stocks to >= 0
  await Product.updateMany({ stock: { $lt: 0 } }, [
    { $set: { stock: 0, available: false } },
  ]);

  // Update customer aggregates from orders (single pass)
  console.log(`Updating customer aggregates...`);
  const aggCustomers = await Order.aggregate([
    { $match: { customerId: { $ne: null } } },
    {
      $group: {
        _id: "$customerId",
        totalOrders: { $sum: 1 },
        totalSpent: { $sum: "$total" },
      },
    },
  ]);
  const custOps = aggCustomers.map((c) => ({
    updateOne: {
      filter: { _id: c._id },
      update: { $set: { totalOrders: c.totalOrders, totalSpent: c.totalSpent } },
    },
  }));
  if (custOps.length) {
    for (let i = 0; i < custOps.length; i += 1000) {
      await Customer.bulkWrite(custOps.slice(i, i + 1000));
    }
  }

  // Insert payments for paid orders
  console.log(`Generating payment records...`);
  const paidOrders = await Order.find({ paymentStatus: "paid" }).select(
    "_id paymentMethod amountReceived",
  ).lean();
  const paymentDocs = paidOrders
    .filter((o) => o.paymentMethod)
    .map((o) => ({
      orderId: o._id,
      method: o.paymentMethod,
      amount: o.amountReceived ?? 0,
    }));
  for (let i = 0; i < paymentDocs.length; i += chunkSize) {
    await Payment.insertMany(paymentDocs.slice(i, i + chunkSize), {
      ordered: false,
    });
  }

  // Inventory logs (sample) - log just the totals
  console.log(`Generating inventory log entries (initial stock-in)...`);
  const logDocs: any[] = [];
  const sampledProducts = await Product.find().limit(200).lean();
  for (const p of sampledProducts) {
    logDocs.push({
      productId: p._id,
      productName: p.name,
      action: "stock-in",
      quantity: p.stock + randInt(10, 50),
      previousStock: 0,
      newStock: p.stock + randInt(10, 50),
      reason: "Initial seed stock",
      userId: userIds["admin"],
      userName: "Admin",
    });
  }
  await InventoryLog.insertMany(logDocs);

  // Counts
  const [pc, oc, cc, payc, ic, uc] = await Promise.all([
    Product.countDocuments(),
    Order.countDocuments(),
    Customer.countDocuments(),
    Payment.countDocuments(),
    InventoryLog.countDocuments(),
    User.countDocuments(),
  ]);
  console.log(`\n=== Seed summary ===`);
  console.log(`Users:            ${uc}`);
  console.log(`Products:         ${pc}`);
  console.log(`Customers:        ${cc}`);
  console.log(`Orders:           ${oc}`);
  console.log(`Payments:         ${payc}`);
  console.log(`Inventory logs:   ${ic}`);

  await mongoose.disconnect();
  console.log("Done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
