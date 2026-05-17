import { Schema, Types, model, models, type Model } from "mongoose";
import {
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type OrderStatus,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/constants";
import { moneyField } from "@/lib/money";

export interface OrderItemDoc {
  productId: Types.ObjectId;
  name: string;
  /** Snapshot of the product's category at the time of sale so historical reports don't shift when a product is recategorized. */
  category: string;
  price: number;
  cost: number;
  quantity: number;
  note?: string;
  discount: number;
  subtotal: number;
}

export interface SplitPaymentDoc {
  method: PaymentMethod;
  amount: number;
}

export interface OrderDoc {
  _id: string;
  orderNumber: string;
  /**
   * Client-supplied idempotency key. When the client retries the same order
   * (e.g. a double-click on "Place Order" or a network retry) we look up the
   * existing order by this key instead of creating a duplicate.
   */
  clientOrderId?: string | null;
  items: OrderItemDoc[];
  customerName?: string;
  customerId?: Types.ObjectId | null;
  tableNumber?: string;
  orderType: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  splitPayments?: SplitPaymentDoc[];
  amountReceived?: number;
  change?: number;
  subtotal: number;
  discount: number;
  tax: number;
  taxPercent: number;
  total: number;
  cashierId?: Types.ObjectId | null;
  cashierName?: string;
  notes?: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const SplitPaymentSchema = new Schema<SplitPaymentDoc>(
  {
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    amount: moneyField({ required: true }),
  },
  { _id: false },
);

const OrderItemSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    category: { type: String, default: "" },
    price: moneyField({ required: true }),
    cost: moneyField({ required: true, default: 0 }),
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, default: "" },
    discount: moneyField({ default: 0 }),
    subtotal: moneyField({ required: true }),
  },
  { _id: false },
);

const OrderSchema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    clientOrderId: { type: String, default: null },
    items: { type: [OrderItemSchema], default: [] },
    customerName: { type: String, default: "" },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    tableNumber: { type: String, default: "" },
    orderType: {
      type: String,
      enum: ORDER_TYPES,
      default: "dine-in",
      required: true,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "unpaid",
      required: true,
    },
    paymentMethod: { type: String, enum: PAYMENT_METHODS },
    splitPayments: { type: [SplitPaymentSchema], default: [] },
    amountReceived: moneyField({ default: 0 }),
    change: moneyField({ default: 0 }),
    subtotal: moneyField({ required: true, default: 0 }),
    discount: moneyField({ required: true, default: 0 }),
    tax: moneyField({ required: true, default: 0 }),
    taxPercent: { type: Number, required: true, default: 0 },
    total: moneyField({ required: true, default: 0 }),
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
    notes: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

OrderSchema.index({ branchId: 1, createdAt: -1, status: 1 });
OrderSchema.index({ branchId: 1, customerId: 1, createdAt: -1 });
OrderSchema.index({ branchId: 1, paymentMethod: 1, createdAt: -1 });
// Partial unique index keeps legacy orders (no clientOrderId) writable while
// rejecting any duplicate replay of a new client-supplied key.
OrderSchema.index(
  { clientOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientOrderId: { $type: "string" } },
  },
);

const Order: Model<OrderDoc> =
  (models.Order as Model<OrderDoc>) || model<OrderDoc>("Order", OrderSchema);

export default Order;
