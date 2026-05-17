"use server";

import { revalidatePath } from "next/cache";
import { Types, type ClientSession } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import { ORDER_TYPES, PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeOrder } from "@/lib/serializers";
import { generateOrderNumber } from "@/lib/utils";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import Product from "@/models/Product";
import Settings from "@/models/Settings";
import {
  buildTrustedOrderTotals,
  type TrustedOrderItem,
  type TrustedOrderTotals,
} from "@/server/order-calculations";
import type { SerializedOrder } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const itemSchema = z.object({
  productId: z.string().refine((value) => Types.ObjectId.isValid(value), {
    message: "Invalid product",
  }),
  name: z.string().optional(),
  price: moneyInputSchema.optional(),
  cost: moneyInputSchema.optional(),
  quantity: z.coerce.number().int().min(1),
  note: z.string().optional().default(""),
  discount: moneyInputSchema.default(0),
});

const splitPaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: moneyInputSchema,
});

const createSchema = z.object({
  // Optional client-supplied idempotency key. Lets a POS terminal retry the
  // exact same submission (e.g. double-click on "Place Order", network blip)
  // without committing two orders. Stored on the Order with a partial unique
  // index so duplicate replays resolve to the original row.
  clientOrderId: z.string().uuid().optional(),
  items: z.array(itemSchema).min(1, "Cart cannot be empty"),
  customerName: z.string().optional().default(""),
  customerId: z
    .string()
    .refine((value) => value === "" || Types.ObjectId.isValid(value), {
      message: "Invalid customer",
    })
    .optional()
    .nullable(),
  tableNumber: z.string().optional().default(""),
  orderType: z.enum(ORDER_TYPES).default("dine-in"),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  splitPayments: z.array(splitPaymentSchema).optional().default([]),
  amountReceived: moneyInputSchema.default(0),
  notes: z.string().optional().default(""),
  discount: moneyInputSchema.default(0),
  taxPercent: z.coerce.number().min(0).default(0),
});

export type CreateOrderInput = z.infer<typeof createSchema>;

type StockActor = { id?: string; name?: string };

/**
 * Decrement stock for each line via an atomic `findOneAndUpdate` with a
 * `$gte: quantity` guard so concurrent orders can't oversell the same row.
 * Emits one InventoryLog per line. Throws on insufficient stock so the
 * surrounding transaction aborts.
 */
async function decrementStockAndLog({
  items,
  branchId,
  actor,
  orderNumber,
  session,
}: {
  items: TrustedOrderItem[];
  branchId: string;
  actor: StockActor;
  orderNumber: string;
  session: ClientSession | null;
}) {
  for (const item of items) {
    const product = await Product.findOneAndUpdate(
      {
        _id: new Types.ObjectId(item.productId),
        available: true,
        stock: { $gte: item.quantity },
        branchId,
      },
      [
        {
          $set: {
            stock: { $subtract: ["$stock", item.quantity] },
            available: {
              $gt: [{ $subtract: ["$stock", item.quantity] }, 0],
            },
          },
        },
      ],
      { new: false, ...sessionOptions(session) },
    );
    if (!product) throw new Error(`${item.name} has insufficient stock`);
    const previousStock = product.stock;
    const newStock = previousStock - item.quantity;
    await InventoryLog.create(
      [
        {
          productId: product._id,
          productName: product.name,
          action: "sale",
          quantity: -item.quantity,
          previousStock,
          newStock,
          reason: `Sale on order ${orderNumber}`,
          userId: actor.id || null,
          userName: actor.name,
          branchId,
        },
      ],
      sessionOptions(session),
    );
  }
}

/**
 * Persist one Payment row per leg for orders that were actually paid at the
 * POS. Pending / unpaid orders skip this (the PayMongo route writes its own
 * Payment row when the customer pays online).
 */
async function recordPayments({
  orderId,
  totals,
  paymentMethod,
  branchId,
  session,
}: {
  orderId: Types.ObjectId | string;
  totals: TrustedOrderTotals;
  paymentMethod: PaymentMethod | undefined;
  branchId: string;
  session: ClientSession | null;
}) {
  if (totals.paymentStatus !== "paid" || !paymentMethod) return;

  const payments =
    paymentMethod === "split"
      ? totals.splitPayments
      : [{ method: paymentMethod, amount: totals.amountReceived }];

  const docs = payments
    .filter((payment) => payment.amount > 0)
    .map((payment) => ({
      orderId,
      method: payment.method,
      amount: payment.amount,
      branchId,
    }));

  if (docs.length === 0) return;
  await Payment.create(docs, sessionOptions(session));
}

/**
 * Bump the lifetime stats on the customer row (if the order had one). The
 * atomic `$inc` keeps concurrent purchases by the same customer from
 * clobbering each other.
 */
async function bumpCustomerStats({
  customerId,
  total,
  session,
}: {
  customerId: string | null | undefined;
  total: number;
  session: ClientSession | null;
}) {
  if (!customerId) return;
  await Customer.findByIdAndUpdate(
    customerId,
    { $inc: { totalOrders: 1, totalSpent: total } },
    sessionOptions(session),
  );
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: number }).code === 11000
  );
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<SerializedOrder> {
  const user = await requireUser(["admin", "manager", "cashier"]);
  const limited = await checkRateLimit({
    key: rateLimitKey("order-create", user.id),
    limit: 30,
    windowMs: 60_000,
  });
  if (!limited.allowed) {
    throw new Error("Too many order attempts. Please wait and try again.");
  }
  const data = createSchema.parse(input);
  await dbConnect();
  const branchId = await getActiveBranchId();

  // Idempotency: if the client already submitted this exact order (same
  // clientOrderId) return the original record instead of creating a duplicate.
  if (data.clientOrderId) {
    const existing = await Order.findOne({
      clientOrderId: data.clientOrderId,
      branchId,
    }).lean();
    if (existing) return serializeOrder(existing as never);
  }

  const settings = await Settings.findOne({ branchId }).lean();
  const taxPercent = settings?.taxPercent ?? 0;
  const paymentMethods = settings?.paymentMethods ?? {
    cash: true,
    gcash: true,
    card: true,
    split: true,
  };

  const productIds = data.items.map((item) => new Types.ObjectId(item.productId));
  const productDocs = await Product.find({ _id: { $in: productIds }, branchId }).lean();
  const totals = buildTrustedOrderTotals({
    items: data.items,
    products: productDocs.map((product) => ({
      id: String(product._id),
      name: product.name,
      category: product.category ?? "",
      price: product.price,
      cost: product.cost,
      stock: product.stock,
      available: product.available,
    })),
    orderDiscount: data.discount,
    taxPercent,
    paymentMethod: data.paymentMethod,
    splitPayments: data.splitPayments,
    amountReceived: data.amountReceived,
    enabledPaymentMethods: paymentMethods,
  });

  let orderObject: unknown = null;
  try {
    await withOptionalTransaction(async (session) => {
      const [order] = await Order.create(
        [
          {
            orderNumber: generateOrderNumber(),
            clientOrderId: data.clientOrderId ?? null,
            items: totals.items.map((item) => ({
              ...item,
              productId: new Types.ObjectId(item.productId),
            })),
            customerName: data.customerName,
            customerId: data.customerId ? new Types.ObjectId(data.customerId) : null,
            tableNumber: data.tableNumber,
            orderType: data.orderType,
            status: "pending",
            paymentStatus: totals.paymentStatus,
            paymentMethod: data.paymentMethod,
            splitPayments:
              data.paymentMethod === "split" ? totals.splitPayments : [],
            amountReceived: totals.amountReceived,
            change: totals.change,
            subtotal: totals.subtotal,
            discount: totals.discount,
            tax: totals.tax,
            taxPercent: totals.taxPercent,
            total: totals.total,
            cashierId: user.id ? new Types.ObjectId(user.id) : null,
            cashierName: user.name,
            notes: data.notes,
            branchId,
          },
        ],
        sessionOptions(session),
      );
      if (!order) throw new Error("Order was not created");

      await decrementStockAndLog({
        items: totals.items,
        branchId,
        actor: { id: user.id, name: user.name },
        orderNumber: order.orderNumber,
        session,
      });

      await recordPayments({
        orderId: order._id,
        totals,
        paymentMethod: data.paymentMethod,
        branchId,
        session,
      });

      await bumpCustomerStats({
        customerId: data.customerId ?? null,
        total: totals.total,
        session,
      });

      await logAudit({
        action: "order.create",
        actor: user,
        entity: "order",
        entityId: String(order._id),
        after: {
          orderNumber: order.orderNumber,
          total: order.total,
          status: order.status,
          paymentStatus: order.paymentStatus,
        },
      });

      orderObject = order.toObject();
    });
  } catch (err) {
    // The partial unique index on `clientOrderId` rejects concurrent submits
    // of the same key; whichever loses the race lands here. Resolve to the
    // order that actually committed instead of surfacing the dup-key error.
    if (data.clientOrderId && isDuplicateKeyError(err)) {
      const replay = await Order.findOne({
        clientOrderId: data.clientOrderId,
        branchId,
      }).lean();
      if (replay) return serializeOrder(replay as never);
    }
    throw err;
  }
  if (!orderObject) throw new Error("Order was not created");

  revalidatePath("/orders");
  revalidatePath("/kitchen");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/products");
  revalidatePath("/reports");

  return serializeOrder(orderObject as never);
}
