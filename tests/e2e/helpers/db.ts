import { Types } from "mongoose";
import mongoose from "mongoose";

let connected = false;

export async function connectTestDb(): Promise<void> {
  if (connected && mongoose.connection.readyState === 1) return;
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI must be set for the E2E test helper to seed/inspect the database.",
    );
  }
  await mongoose.connect(uri);
  connected = true;
}

export async function disconnectTestDb(): Promise<void> {
  if (!connected) return;
  await mongoose.disconnect();
  connected = false;
}

export async function ensureProduct(input: {
  name: string;
  category?: string;
  price: number;
  cost?: number;
  stock: number;
  branchId?: string;
}): Promise<{ id: string; name: string; price: number; stock: number }> {
  const { default: Product } = await import("@/models/Product");
  const branchId = input.branchId ?? "main";
  await Product.deleteMany({ name: input.name, branchId });
  const doc = await Product.create({
    name: input.name,
    productCode: `E2E-${input.name.replace(/\s+/g, "-").toUpperCase()}`,
    category: input.category ?? "E2E",
    productType: "finished",
    unit: "piece",
    isRawMaterial: false,
    isFinishedGood: true,
    price: input.price,
    cost: input.cost ?? Math.floor(input.price / 2),
    stock: input.stock,
    lowStockAlert: 5,
    available: input.stock > 0,
    branchId,
  });
  return {
    id: String(doc._id),
    name: doc.name,
    price: doc.price,
    stock: doc.stock,
  };
}

export async function deleteProductByName(
  name: string,
  branchId = "main",
): Promise<void> {
  const { default: Product } = await import("@/models/Product");
  await Product.deleteMany({ name, branchId });
}

export async function createPendingOrder(input: {
  product: { id: string; name: string; price: number };
  quantity?: number;
  cashierName?: string;
  branchId?: string;
}): Promise<{ id: string; orderNumber: string }> {
  const { default: Order } = await import("@/models/Order");
  const { default: Counter } = await import("@/models/Counter");
  const branchId = input.branchId ?? "main";
  const quantity = input.quantity ?? 1;
  const lineTotal = input.product.price * quantity;
  const counter = await Counter.findOneAndUpdate(
    { key: `orderNumber:${branchId}` },
    { $inc: { value: 1 } },
    { upsert: true, new: true },
  );
  const orderNumber = `E2E-${String(counter?.value ?? 1).padStart(4, "0")}-${Date.now() % 10_000}`;
  const doc = await Order.create({
    orderNumber,
    items: [
      {
        productId: new Types.ObjectId(input.product.id),
        name: input.product.name,
        category: "E2E",
        price: input.product.price,
        cost: 0,
        quantity,
        note: "",
        discount: 0,
        subtotal: lineTotal,
      },
    ],
    customerName: "E2E Customer",
    customerId: null,
    tableNumber: "",
    orderType: "takeout",
    status: "pending",
    paymentStatus: "unpaid",
    splitPayments: [],
    amountReceived: 0,
    change: 0,
    subtotal: lineTotal,
    discount: 0,
    tax: 0,
    taxPercent: 0,
    total: lineTotal,
    cashierName: input.cashierName ?? "E2E Seeder",
    notes: "",
    branchId,
  });
  return { id: String(doc._id), orderNumber: doc.orderNumber };
}

export async function deleteOrder(id: string): Promise<void> {
  const { default: Order } = await import("@/models/Order");
  await Order.findByIdAndDelete(id).catch(() => undefined);
}

export async function countOrdersByClientId(
  clientOrderId: string,
  branchId = "main",
): Promise<number> {
  const { default: Order } = await import("@/models/Order");
  return Order.countDocuments({ branchId, clientOrderId });
}

export async function deleteOrdersByClientId(
  clientOrderId: string,
  branchId = "main",
): Promise<void> {
  const { default: Order } = await import("@/models/Order");
  await Order.deleteMany({ branchId, clientOrderId });
}

export async function getOrder(id: string): Promise<{
  id: string;
  status: string;
  paymentStatus: string;
} | null> {
  const { default: Order } = await import("@/models/Order");
  const doc = await Order.findById(id).lean();
  if (!doc) return null;
  return {
    id: String(doc._id),
    status: String(doc.status),
    paymentStatus: String(doc.paymentStatus),
  };
}
