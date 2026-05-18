import { asMoney } from "@/lib/money";
import type { ExpenseBodegaDoc } from "@/models/ExpenseBodega";
import type { SaleDoc, SaleItemDoc } from "@/models/Sale";
import type {
  SerializedExpenseBodega,
  SerializedSale,
  SerializedSaleItem,
} from "@/types";

import { id, normalizeExpenseCategory } from "./common";

function serializeSaleItem(item: SaleItemDoc): SerializedSaleItem {
  return {
    productId: item.productId ? id(item.productId) : null,
    productName: item.productName,
    category: item.category ?? "",
    quantity: item.quantity,
    price: asMoney(item.price),
    cost: asMoney(item.cost ?? 0),
    lineTotal: asMoney(item.lineTotal),
    lineCost: asMoney(item.lineCost ?? 0),
    remarks: item.remarks ?? "",
  };
}

export function serializeSale(doc: SaleDoc): SerializedSale {
  return {
    id: id(doc._id),
    receiptNumber: doc.receiptNumber,
    saleDate: doc.saleDate.toISOString(),
    customerId: doc.customerId ? id(doc.customerId) : null,
    customerName: doc.customerName ?? "",
    source: doc.source,
    items: (doc.items ?? []).map(serializeSaleItem),
    subtotal: asMoney(doc.subtotal),
    discount: asMoney(doc.discount),
    total: asMoney(doc.total),
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeExpenseBodega(
  doc: ExpenseBodegaDoc,
): SerializedExpenseBodega {
  return {
    id: id(doc._id),
    name: doc.name ?? "",
    category: normalizeExpenseCategory(doc.category),
    expenseDate: doc.expenseDate.toISOString(),
    amount: asMoney(doc.amount),
    remarks: doc.remarks ?? "",
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
