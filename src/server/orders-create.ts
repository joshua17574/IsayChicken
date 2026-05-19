"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import { ORDER_TYPES, PAYMENT_METHODS } from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeOrder } from "@/lib/serializers";
import {
  type ActionResult,
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";
import Counter from "@/models/Counter";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import Product from "@/models/Product";
import Settings from "@/models/Settings";
import { buildTrustedOrderTotals } from "@/server/order-calculations";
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
  clientOrderId: z.string().uuid().optional(),
});

function isDuplicateKeyError(
  error: unknown,
): error is { code: number; keyPattern?: Record<string, unknown> } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === 11000
  );
}

function todayDateCode(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/**
 * Atomic per-day, per-branch order number. Uses a Counter document keyed by
 * `orderNumber:<branchId>:<yymmdd>` and a single `$inc` upsert so concurrent
 * callers cannot collide on the suffix (the previous random-suffix generator
 * had ~10k unique values per day, which is well within birthday-collision
 * range for a busy branch).
 */
async function nextOrderNumber(branchId: string): Promise<string> {
  const dateCode = todayDateCode();
  const counter = await Counter.findOneAndUpdate(
    { key: `orderNumber:${branchId}:${dateCode}` },
    { $inc: { value: 1 } },
    { upsert: true, new: true },
  ).lean();
  const seq = String(counter?.value ?? 1).padStart(4, "0");
  return `ISF-${dateCode}-${seq}`;
}

export type CreateOrderInput = z.infer<typeof createSchema>;

export type CreateOrderResult = ActionResult<SerializedOrder>;

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  try {
    const user = await requireUser(["admin", "manager", "cashier"]);
    const limited = await checkRateLimit({
      key: rateLimitKey("order-create", user.id),
      limit: 30,
      windowMs: 60_000,
    });
    if (!limited.allowed) {
      return actionError("Too many order attempts. Please wait and try again.");
    }
    const data = createSchema.parse(input);
    await dbConnect();
    const branchId = await getActiveBranchId();

    if (data.clientOrderId) {
      const existing = await Order.findOne({
        branchId,
        clientOrderId: data.clientOrderId,
      });
      if (existing) {
        return actionOk(serializeOrder(existing.toObject() as never));
      }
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
    const productDocs = await Product.find({
      _id: { $in: productIds },
      branchId,
    }).lean();
    const totals = buildTrustedOrderTotals({
      items: data.items,
      products: productDocs.map((product) => ({
        id: String(product._id),
        name: product.name,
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

    const productById = new Map(
      productDocs.map((product) => [String(product._id), product]),
    );
    const productCategoryById = new Map(
      productDocs.map((product) => [String(product._id), product.category ?? ""]),
    );

    // Generate the order number outside the transaction so its single round
    // trip is not bound to transaction retries; uniqueness is still guarded
    // by the unique index on `orderNumber`.
    const orderNumber = await nextOrderNumber(branchId);

    let orderObject: unknown = null;
    let duplicateClientOrderId = false;
    try {
      await withOptionalTransaction(async (session) => {
        const [order] = await Order.create(
          [
            {
              orderNumber,
              clientOrderId: data.clientOrderId ?? null,
              items: totals.items.map((item) => ({
                ...item,
                productId: new Types.ObjectId(item.productId),
                category: productCategoryById.get(item.productId) ?? "",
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

        // Decrement stock for every item in a single round trip. The per-op
        // filter keeps the conditional `stock >= quantity` guarantee so we
        // still cannot oversell even with a concurrent transaction running
        // against the same product.
        const stockOps = totals.items.map((item) => ({
          updateOne: {
            filter: {
              _id: new Types.ObjectId(item.productId),
              branchId,
              available: true,
              stock: { $gte: item.quantity },
            },
            update: [
              {
                $set: {
                  stock: { $subtract: ["$stock", item.quantity] },
                  available: {
                    $gt: [{ $subtract: ["$stock", item.quantity] }, 0],
                  },
                },
              },
            ],
          },
        }));
        const stockResult = await Product.bulkWrite(stockOps, {
          ordered: true,
          ...sessionOptions(session),
        });
        if ((stockResult.modifiedCount ?? 0) < totals.items.length) {
          const failed = totals.items.find((item) => {
            const snap = productById.get(item.productId);
            return !snap || !snap.available || snap.stock < item.quantity;
          });
          throw new Error(
            `${failed?.name ?? "Item"} has insufficient stock`,
          );
        }

        // Build the inventory log entries in one insertMany. previousStock /
        // newStock are derived from the snapshot we already loaded above,
        // which mirrors the prior per-item findOneAndUpdate({new:false})
        // semantics — duplicate products in a cart are rejected upstream by
        // buildTrustedOrderTotals, so the snapshot is always consistent.
        const logs = totals.items.map((item) => {
          const snap = productById.get(item.productId);
          const previousStock = snap?.stock ?? 0;
          return {
            productId: new Types.ObjectId(item.productId),
            productName: snap?.name ?? item.name,
            action: "sale" as const,
            quantity: -item.quantity,
            previousStock,
            newStock: previousStock - item.quantity,
            reason: `Sale on order ${order.orderNumber}`,
            userId: user.id || null,
            userName: user.name,
            branchId,
          };
        });
        await InventoryLog.insertMany(logs, sessionOptions(session) ?? {});

        if (totals.paymentStatus === "paid" && data.paymentMethod) {
          const payments =
            data.paymentMethod === "split"
              ? totals.splitPayments
              : [{ method: data.paymentMethod, amount: totals.amountReceived }];
          await Payment.create(
            payments
              .filter((payment) => payment.amount > 0)
              .map((payment) => ({
                orderId: order._id,
                method: payment.method,
                amount: payment.amount,
                branchId,
              })),
            sessionOptions(session),
          );
        }

        if (data.customerId) {
          await Customer.findByIdAndUpdate(
            data.customerId,
            { $inc: { totalOrders: 1, totalSpent: totals.total } },
            sessionOptions(session),
          );
        }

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
    } catch (error) {
      if (
        data.clientOrderId &&
        isDuplicateKeyError(error) &&
        error.keyPattern?.clientOrderId
      ) {
        duplicateClientOrderId = true;
      } else {
        throw error;
      }
    }

    if (duplicateClientOrderId && data.clientOrderId) {
      const existing = await Order.findOne({
        branchId,
        clientOrderId: data.clientOrderId,
      });
      if (existing) {
        return actionOk(serializeOrder(existing.toObject() as never));
      }
    }

    if (!orderObject) return actionError("Order was not created");

    revalidatePath("/orders");
    revalidatePath("/kitchen");
    revalidatePath("/dashboard");
    revalidatePath("/inventory");
    revalidatePath("/products");
    revalidatePath("/reports");

    return actionOk(serializeOrder(orderObject as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to create order");
  }
}
