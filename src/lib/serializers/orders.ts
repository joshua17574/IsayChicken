import { asMoney } from "@/lib/money";
import type { OrderDoc, OrderItemDoc } from "@/models/Order";
import type { SerializedOrder, SerializedOrderItem } from "@/types";

import { id } from "./common";

function serializeOrderItem(item: OrderItemDoc): SerializedOrderItem {
  return {
    productId: id(item.productId),
    name: item.name,
    category: item.category ?? "",
    price: asMoney(item.price),
    cost: asMoney(item.cost),
    quantity: item.quantity,
    note: item.note,
    discount: asMoney(item.discount),
    subtotal: asMoney(item.subtotal),
  };
}

export function serializeOrder(doc: OrderDoc): SerializedOrder {
  return {
    id: id(doc._id),
    orderNumber: doc.orderNumber,
    clientOrderId: doc.clientOrderId ?? undefined,
    items: doc.items.map(serializeOrderItem),
    customerName: doc.customerName,
    customerId: doc.customerId ? id(doc.customerId) : null,
    tableNumber: doc.tableNumber,
    orderType: doc.orderType,
    status: doc.status,
    paymentStatus: doc.paymentStatus,
    paymentMethod: doc.paymentMethod,
    splitPayments: (doc.splitPayments ?? []).map((p) => ({
      method: p.method,
      amount: asMoney(p.amount),
    })),
    amountReceived: doc.amountReceived ? asMoney(doc.amountReceived) : undefined,
    change: doc.change ? asMoney(doc.change) : undefined,
    subtotal: asMoney(doc.subtotal),
    discount: asMoney(doc.discount),
    tax: asMoney(doc.tax),
    taxPercent: doc.taxPercent,
    total: asMoney(doc.total),
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName,
    notes: doc.notes,
    branchId: doc.branchId ?? "main",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
