import { asMoney } from "@/lib/money";
import type { CustomerDoc } from "@/models/Customer";
import type { CustomerPaymentDoc } from "@/models/CustomerPayment";
import type { SupplierDoc } from "@/models/Supplier";
import type {
  SerializedCustomer,
  SerializedCustomerPayment,
  SerializedSupplier,
} from "@/types";

import { id } from "./common";

export function serializeSupplier(doc: SupplierDoc): SerializedSupplier {
  return {
    id: id(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    address: doc.address,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeCustomer(doc: CustomerDoc): SerializedCustomer {
  return {
    id: id(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    address: doc.address,
    type: doc.type ?? "Sale",
    notes: doc.notes,
    totalOrders: doc.totalOrders,
    totalBodegaSales: doc.totalBodegaSales ?? 0,
    totalSpent: asMoney(doc.totalSpent),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeCustomerPayment(
  doc: CustomerPaymentDoc,
): SerializedCustomerPayment {
  return {
    id: id(doc._id),
    customerId: doc.customerId ? id(doc.customerId) : null,
    customerName: doc.customerName ?? "",
    paymentDate: doc.paymentDate.toISOString(),
    amount: asMoney(doc.amount),
    referenceNo: doc.referenceNo ?? "",
    receiptImageUrl: doc.receiptImageUrl ?? "",
    remarks: doc.remarks ?? "",
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
