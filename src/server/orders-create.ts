"use server";

import { revalidatePath } from "next/cache";
import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { ORDER_TYPES, PAYMENT_METHODS } from "@/lib/constants";
import { dbConnect } from "@/lib/mongodb";
import { serializeOrder } from "@/lib/serializers";
import { generateOrderNumber } from "@/lib/utils";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import Product from "@/models/Product";
import Settings from "@/models/Settings";
import { buildTrustedOrderTotals } from "@/server/order-calculations";
import type { SerializedOrder } from "@/types";

const itemSchema = z.object({
  productId: z.string().refine((value) => Types.ObjectId.isValid(value), {
    message: "Invalid product",
  }),
  name: z.string().optional(),
  price: z.coerce.number().min(0).optional(),
  cost: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().int().min(1),
  note: z.string().optional().default(""),
  discount: z.coerce.number().min(0).default(0),
});

const splitPaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: z.coerce.number().min(0),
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
  amountReceived: z.coerce.number().min(0).default(0),
  notes: z.string().optional().default(""),
  discount: z.coerce.number().min(0).default(0),
  taxPercent: z.coerce.number().min(0).default(0),
});

export type CreateOrderInput = z.infer<typeof createSchema>;

export async function createOrder(
  input: CreateOrderInput,
): Promise<SerializedOrder> {
  const user = await requireUser(["admin", "manager", "cashier"]);
  const data = createSchema.parse(input);
  await dbConnect();

  const settings = await Settings.findOne();
  const taxPercent = settings?.taxPercent ?? 0;
  const paymentMethods = settings?.paymentMethods ?? {
    cash: true,
    gcash: true,
    card: true,
    split: true,
  };

  const productIds = data.items.map((item) => new Types.ObjectId(item.productId));
  const productDocs = await Product.find({ _id: { $in: productIds } }).lean();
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

  const session = await mongoose.startSession();
  let orderObject: unknown = null;
  try {
    await session.withTransaction(async () => {
      const [order] = await Order.create(
        [
          {
            orderNumber: generateOrderNumber(),
            items: totals.items.map((item) => ({
              ...item,
              productId: new Types.ObjectId(item.productId),
            })),
            customerName: data.customerName,
            customerId: data.customerId
              ? new Types.ObjectId(data.customerId)
              : null,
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
          },
        ],
        { session },
      );

      for (const item of totals.items) {
        const product = await Product.findOneAndUpdate(
          {
            _id: new Types.ObjectId(item.productId),
            available: true,
            stock: { $gte: item.quantity },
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
          { new: false, session },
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
              reason: `Sale on order ${order.orderNumber}`,
              userId: user.id || null,
              userName: user.name,
            },
          ],
          { session },
        );
      }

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
            })),
          { session },
        );
      }

      if (data.customerId) {
        await Customer.findByIdAndUpdate(
          data.customerId,
          { $inc: { totalOrders: 1, totalSpent: totals.total } },
          { session },
        );
      }

      orderObject = order.toObject();
    });
  } finally {
    await session.endSession();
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
