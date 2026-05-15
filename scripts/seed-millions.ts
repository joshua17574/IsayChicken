/**
 * Memory-safe seed for stress testing IsayChicken POS.
 *
 * Defaults: 1,000,000 orders, 5,000 products, 50,000 customers.
 *
 * Override via env:
 *   SEED_PRODUCTS=5000 SEED_ORDERS=1000000 SEED_CUSTOMERS=50000 \
 *     npx tsx scripts/seed-millions.ts
 *
 * The script inserts in chunks (10k orders per batch by default) to keep RSS
 * bounded.  It only updates per-product stock totals once at the end, and
 * skips writing per-line InventoryLog rows for orders (which would otherwise
 * be ~3M rows).
 */

import "dotenv/config";
import { config as loadDotenv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose, { Types } from "mongoose";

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

const NUM_PRODUCTS = parseInt(process.env.SEED_PRODUCTS || "5000", 10);
const NUM_ORDERS = parseInt(process.env.SEED_ORDERS || "1000000", 10);
const NUM_CUSTOMERS = parseInt(process.env.SEED_CUSTOMERS || "50000", 10);
const BATCH = parseInt(process.env.SEED_BATCH || "10000", 10);
const PAYMENT_BATCH = parseInt(process.env.SEED_PAYMENT_BATCH || "10000", 10);
const DAYS = parseInt(process.env.SEED_DAYS || "180", 10);

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const ADJ = [
  "Crispy", "Spicy", "Honey", "Garlic", "Sweet", "Smoky", "Buttered", "Cheesy",
  "Korean", "Original", "Hot", "Mild", "Buffalo", "BBQ", "Lemon", "Pepper",
  "Salted", "Roasted", "Grilled", "Fried", "Glazed", "Crunchy", "Saucy",
  "Tangy", "Zesty", "Smothered", "Charred", "Citrus", "Maple", "Tropical",
];
const NOUN = [
  "Chicken", "Wings", "Drumstick", "Thigh", "Tenders", "Fillet", "Burger",
  "Sandwich", "Wrap", "Rice Bowl", "Noodles", "Fries", "Combo", "Bucket",
  "Platter", "Meal", "Salad", "Soup", "Snack", "Strips", "Skewer", "Pasta",
  "Pizza", "Roll", "Taco",
];
const SIZE = [
  "Solo", "Regular", "Large", "Family", "Mini", "Jumbo", "Party", "1pc", "2pc",
  "3pc", "6pc", "8pc", "10pc", "Box", "Tray",
];

function fmtMs(ms: number): string {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function fmtMem(): string {
  const u = process.memoryUsage();
  return `rss=${Math.round(u.rss / 1024 / 1024)}MB heap=${Math.round(u.heapUsed / 1024 / 1024)}MB`;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  console.log(
    `Seeding ${NUM_PRODUCTS.toLocaleString()} products, ${NUM_CUSTOMERS.toLocaleString()} customers, ${NUM_ORDERS.toLocaleString()} orders.`,
  );
  const t0 = Date.now();

  await mongoose.connect(uri, { maxPoolSize: 16 });
  console.log("Connected to MongoDB");

  // Settings
  if (!(await Settings.findOne())) await Settings.create({});

  // Categories
  await Category.bulkWrite(
    DEFAULT_CATEGORIES.map((name) => ({
      updateOne: {
        filter: { name },
        update: { $setOnInsert: { name, active: true } },
        upsert: true,
      },
    })),
  );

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
  console.log(`Users ready (${Object.keys(userIds).join(", ")})`);

  // Wipe existing transactional data so we can measure seed time honestly.
  console.log("Wiping existing products / orders / payments / inventory logs / customers...");
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    Payment.deleteMany({}),
    InventoryLog.deleteMany({}),
    Customer.deleteMany({}),
  ]);

  // ---- Products ----
  console.log(`Generating ${NUM_PRODUCTS.toLocaleString()} products...`);
  {
    let inserted = 0;
    let buf: any[] = [];
    let n = 0;
    while (inserted < NUM_PRODUCTS) {
      n++;
      const name = `${pick(ADJ)} ${pick(NOUN)} ${pick(SIZE)} #${n}`;
      const cost = randInt(15, 320);
      const price = cost + randInt(20, 200);
      buf.push({
        name,
        category: pick(DEFAULT_CATEGORIES),
        price,
        cost,
        stock: randInt(20, 5000),
        lowStockAlert: 10,
        available: Math.random() > 0.05,
        description: "",
        imageUrl: "",
      });
      if (buf.length >= 5000) {
        await Product.insertMany(buf, { ordered: false });
        inserted += buf.length;
        buf = [];
        process.stdout.write(`  products: ${inserted.toLocaleString()}/${NUM_PRODUCTS.toLocaleString()}  ${fmtMem()}\r`);
      }
    }
    if (buf.length) {
      await Product.insertMany(buf, { ordered: false });
      inserted += buf.length;
    }
    process.stdout.write(
      `  products: ${inserted.toLocaleString()}/${NUM_PRODUCTS.toLocaleString()}  ${fmtMem()}\n`,
    );
  }

  // Pull product summary into memory once. Even at 5k products this is small.
  const productCache = await Product.find()
    .select("_id name price cost stock category")
    .lean();
  console.log(`  loaded ${productCache.length.toLocaleString()} products into cache (${fmtMem()})`);

  // ---- Customers ----
  console.log(`Generating ${NUM_CUSTOMERS.toLocaleString()} customers...`);
  {
    let inserted = 0;
    let buf: any[] = [];
    for (let i = 1; i <= NUM_CUSTOMERS; i++) {
      buf.push({
        name: `Customer ${i}`,
        phone: `+639170${String(1000000 + i).padStart(7, "0")}`,
        address: `${i} Sample Street, Manila`,
        notes: i % 13 === 0 ? "VIP" : "",
        totalOrders: 0,
        totalSpent: 0,
      });
      if (buf.length >= 5000) {
        await Customer.insertMany(buf, { ordered: false });
        inserted += buf.length;
        buf = [];
        process.stdout.write(
          `  customers: ${inserted.toLocaleString()}/${NUM_CUSTOMERS.toLocaleString()}  ${fmtMem()}\r`,
        );
      }
    }
    if (buf.length) {
      await Customer.insertMany(buf, { ordered: false });
      inserted += buf.length;
    }
    process.stdout.write(
      `  customers: ${inserted.toLocaleString()}/${NUM_CUSTOMERS.toLocaleString()}  ${fmtMem()}\n`,
    );
  }

  // We don't pull all customers; pick random ids by sampling from `_id`
  // sequence after creation. We need an array of ObjectIds.
  const customerIds = (
    await Customer.find()
      .select("_id")
      .lean()
  ).map((c) => c._id as unknown as Types.ObjectId);
  console.log(`  loaded ${customerIds.length.toLocaleString()} customer ids (${fmtMem()})`);

  // ---- Orders (heavy) ----
  console.log(`Generating ${NUM_ORDERS.toLocaleString()} orders in batches of ${BATCH.toLocaleString()}...`);
  const cashierId = userIds["cashier"];
  const totalSoldByProduct = new Map<string, number>();
  const customerAggregates = new Map<string, { count: number; spent: number }>();
  // Distribute orders across DAYS days with a recency bias so dashboards have data today.
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const tStart = Date.now();
  let inserted = 0;
  let nextOrderSeq = 0;
  const yy = (d: Date) => String(d.getUTCFullYear()).slice(-2);
  const dd = (d: Date) => String(d.getUTCDate()).padStart(2, "0");
  const mm = (d: Date) => String(d.getUTCMonth() + 1).padStart(2, "0");
  while (inserted < NUM_ORDERS) {
    const size = Math.min(BATCH, NUM_ORDERS - inserted);
    const batch: any[] = new Array(size);
    for (let i = 0; i < size; i++) {
      // Recency bias: 35% of orders fall in the last 7 days.
      const useRecent = Math.random() < 0.35;
      const daysAgo = useRecent ? Math.random() * 7 : Math.random() * DAYS;
      const created = new Date(now - daysAgo * dayMs);
      const numItems = randInt(1, 5);
      const items: any[] = new Array(numItems);
      let subtotal = 0;
      for (let j = 0; j < numItems; j++) {
        const p = productCache[randInt(0, productCache.length - 1)];
        const qty = randInt(1, 4);
        const lineSubtotal = p.price * qty;
        items[j] = {
          productId: p._id,
          name: p.name,
          price: p.price,
          cost: p.cost,
          quantity: qty,
          note: "",
          discount: 0,
          subtotal: lineSubtotal,
        };
        subtotal += lineSubtotal;
        const k = String(p._id);
        totalSoldByProduct.set(k, (totalSoldByProduct.get(k) ?? 0) + qty);
      }
      const discount = Math.random() < 0.15 ? randInt(5, 50) : 0;
      const taxPercent = 12;
      const taxable = Math.max(0, subtotal - discount);
      const tax = +(taxable * (taxPercent / 100)).toFixed(2);
      const total = +(taxable + tax).toFixed(2);

      const status = pick(ORDER_STATUSES);
      const orderType = pick(ORDER_TYPES);
      const paymentMethod = pick(PAYMENT_METHODS);
      const isPaid =
        status === "completed" ||
        (status !== "cancelled" && Math.random() < 0.7);
      const amountReceived = isPaid ? total + (paymentMethod === "cash" ? randInt(0, 100) : 0) : 0;
      const change = isPaid ? Math.max(0, +(amountReceived - total).toFixed(2)) : 0;

      const useCustomer = Math.random() < 0.4;
      const customerId = useCustomer
        ? customerIds[randInt(0, customerIds.length - 1)]
        : null;
      if (customerId) {
        const k = String(customerId);
        const cur = customerAggregates.get(k) ?? { count: 0, spent: 0 };
        cur.count += 1;
        cur.spent += total;
        customerAggregates.set(k, cur);
      }

      nextOrderSeq++;
      const seqPart = nextOrderSeq.toString(36).padStart(7, "0").toUpperCase();
      const orderNumber = `ISF-${yy(created)}${mm(created)}${dd(created)}-${seqPart}`;

      batch[i] = {
        orderNumber,
        items,
        customerName: useCustomer ? `Customer #${randInt(1, NUM_CUSTOMERS)}` : "",
        customerId,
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
        cashierId,
        cashierName: "Cashier Pam",
        notes: "",
        createdAt: created,
        updatedAt: created,
      };
    }
    await Order.insertMany(batch, { ordered: false, lean: true });
    inserted += size;

    // Periodic payment flush so we don't keep an array of all paid orders.
    const now2 = Date.now();
    const elapsed = now2 - tStart;
    const rate = inserted / (elapsed / 1000);
    const eta = (NUM_ORDERS - inserted) / Math.max(1, rate);
    process.stdout.write(
      `  orders: ${inserted.toLocaleString()}/${NUM_ORDERS.toLocaleString()}  ${rate.toFixed(0)}/s  ETA ${fmtMs(eta * 1000)}  ${fmtMem()}\r`,
    );
  }
  process.stdout.write("\n");

  // ---- Stock decrement (one bulk per product) ----
  console.log(`Decrementing product stock based on simulated sales (${totalSoldByProduct.size.toLocaleString()} products)...`);
  {
    const ops: any[] = [];
    for (const [pid, qty] of totalSoldByProduct.entries()) {
      ops.push({
        updateOne: {
          filter: { _id: new Types.ObjectId(pid) },
          update: { $inc: { stock: -qty } },
        },
      });
      if (ops.length >= 5000) {
        await Product.bulkWrite(ops, { ordered: false });
        ops.length = 0;
      }
    }
    if (ops.length) await Product.bulkWrite(ops, { ordered: false });
    // Clamp negative stocks
    await Product.updateMany({ stock: { $lt: 0 } }, [
      { $set: { stock: 0, available: false } },
    ]);
  }

  // ---- Customer aggregates (one bulk per customer that ordered) ----
  console.log(`Updating customer aggregates (${customerAggregates.size.toLocaleString()} customers)...`);
  {
    const ops: any[] = [];
    for (const [cid, agg] of customerAggregates.entries()) {
      ops.push({
        updateOne: {
          filter: { _id: new Types.ObjectId(cid) },
          update: { $set: { totalOrders: agg.count, totalSpent: agg.spent } },
        },
      });
      if (ops.length >= 5000) {
        await Customer.bulkWrite(ops, { ordered: false });
        ops.length = 0;
      }
    }
    if (ops.length) await Customer.bulkWrite(ops, { ordered: false });
  }

  // ---- Payments (stream paid orders, write in batches) ----
  console.log("Generating payment records (streamed cursor)...");
  {
    const cursor = Order.find({ paymentStatus: "paid" })
      .select("_id paymentMethod amountReceived")
      .lean()
      .cursor();
    let buf: any[] = [];
    let inserted = 0;
    for await (const o of cursor as any) {
      if (!o.paymentMethod) continue;
      buf.push({
        orderId: o._id,
        method: o.paymentMethod,
        amount: o.amountReceived ?? 0,
      });
      if (buf.length >= PAYMENT_BATCH) {
        await Payment.insertMany(buf, { ordered: false });
        inserted += buf.length;
        buf = [];
        process.stdout.write(`  payments: ${inserted.toLocaleString()}  ${fmtMem()}\r`);
      }
    }
    if (buf.length) {
      await Payment.insertMany(buf, { ordered: false });
      inserted += buf.length;
    }
    process.stdout.write(`  payments: ${inserted.toLocaleString()}  ${fmtMem()}\n`);
  }

  // Inventory logs (a small representative sample, not per-line)
  console.log("Inserting representative inventory log entries...");
  {
    const sample = await Product.find().limit(200).lean();
    const ops = sample.map((p) => ({
      productId: p._id,
      productName: p.name,
      action: "stock-in" as const,
      quantity: p.stock + 100,
      previousStock: 0,
      newStock: p.stock + 100,
      reason: "Initial seed stock",
      userId: userIds["admin"],
      userName: "Admin",
    }));
    await InventoryLog.insertMany(ops);
  }

  // ---- Final counts ----
  const [pc, oc, cc, payc, ic, uc] = await Promise.all([
    Product.countDocuments(),
    Order.countDocuments(),
    Customer.countDocuments(),
    Payment.countDocuments(),
    InventoryLog.countDocuments(),
    User.countDocuments(),
  ]);
  console.log(`\n=== Seed summary ===`);
  console.log(`Users:            ${uc.toLocaleString()}`);
  console.log(`Products:         ${pc.toLocaleString()}`);
  console.log(`Customers:        ${cc.toLocaleString()}`);
  console.log(`Orders:           ${oc.toLocaleString()}`);
  console.log(`Payments:         ${payc.toLocaleString()}`);
  console.log(`Inventory logs:   ${ic.toLocaleString()}`);
  console.log(`Total time:       ${fmtMs(Date.now() - t0)}`);
  console.log(`Final memory:     ${fmtMem()}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
