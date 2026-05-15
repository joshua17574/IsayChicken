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

export interface OrderItemDoc {
  productId: Types.ObjectId;
  name: string;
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
  totalCost: number;
  cashierId?: Types.ObjectId | null;
  cashierName?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SplitPaymentSchema = new Schema<SplitPaymentDoc>(
  {
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const OrderItemSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, default: 0 },
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, default: "" },
    discount: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const OrderSchema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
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
    amountReceived: { type: Number, default: 0 },
    change: { type: Number, default: 0 },
    subtotal: { type: Number, required: true, default: 0 },
    discount: { type: Number, required: true, default: 0 },
    tax: { type: Number, required: true, default: 0 },
    taxPercent: { type: Number, required: true, default: 0 },
    total: { type: Number, required: true, default: 0 },
    totalCost: { type: Number, required: true, default: 0 },
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { timestamps: true },
);

// Indexes tuned for scale: orders list by recency (and by status), reports by date range,
// customer order history, and payment status filtering.
OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ paymentStatus: 1, createdAt: -1 });
OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ orderType: 1, createdAt: -1 });

const Order: Model<OrderDoc> =
  (models.Order as Model<OrderDoc>) || model<OrderDoc>("Order", OrderSchema);

export default Order;
