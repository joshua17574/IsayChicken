import { asMoney } from "@/lib/money";
import type { CategoryDoc } from "@/models/Category";
import type { CustomerDoc } from "@/models/Customer";
import type { InventoryLogDoc } from "@/models/InventoryLog";
import type { OrderDoc, OrderItemDoc } from "@/models/Order";
import type { DeliveryDoc } from "@/models/Delivery";
import type { ProductDoc } from "@/models/Product";
import type {
  PurchaseBatchDoc,
  PurchaseItemDoc,
} from "@/models/PurchaseBatch";
import type { CustomerPaymentDoc } from "@/models/CustomerPayment";
import type { ExpenseBodegaDoc } from "@/models/ExpenseBodega";
import type { SaleDoc, SaleItemDoc } from "@/models/Sale";
import type { SettingsDoc } from "@/models/Settings";
import type { SliceRecordDoc } from "@/models/SliceRecord";
import type { StandardPackDoc } from "@/models/StandardPack";
import type { SupplierDoc } from "@/models/Supplier";
import type { UserDoc } from "@/models/User";
import type {
  SerializedCategory,
  SerializedCustomer,
  SerializedCustomerPayment,
  SerializedDelivery,
  SerializedExpenseBodega,
  SerializedInventoryLog,
  SerializedOrder,
  SerializedOrderItem,
  SerializedProduct,
  SerializedPurchaseBatch,
  SerializedPurchaseItem,
  SerializedSale,
  SerializedSaleItem,
  SerializedSettings,
  SerializedSliceRecord,
  SerializedStandardPack,
  SerializedSupplier,
  SerializedUser,
} from "@/types";

function id(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  return String(v);
}

export function serializeUser(doc: UserDoc): SerializedUser {
  return {
    id: id(doc._id),
    name: doc.name,
    username: doc.username,
    role: doc.role,
    active: doc.active,
    branchId: doc.branchId ?? "main",
    allowedBranchIds: Array.isArray(doc.allowedBranchIds)
      ? doc.allowedBranchIds.filter((b): b is string => typeof b === "string")
      : [],
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeCategory(doc: CategoryDoc): SerializedCategory {
  return {
    id: id(doc._id),
    name: doc.name,
    description: doc.description,
    active: doc.active,
  };
}

export function serializeProduct(doc: ProductDoc): SerializedProduct {
  return {
    id: id(doc._id),
    name: doc.name,
    category: doc.category,
    categoryId: doc.categoryId ? id(doc.categoryId) : null,
    price: asMoney(doc.price),
    cost: asMoney(doc.cost),
    stock: doc.stock,
    lowStockAlert: doc.lowStockAlert,
    imageUrl: doc.imageUrl ?? "",
    available: doc.available,
    description: doc.description ?? "",
    branchId: doc.branchId ?? "main",
  };
}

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
    totalSpent: asMoney(doc.totalSpent),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeOrderItem(item: OrderItemDoc): SerializedOrderItem {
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

export function serializeInventoryLog(
  doc: InventoryLogDoc,
): SerializedInventoryLog {
  return {
    id: id(doc._id),
    productId: id(doc.productId),
    productName: doc.productName,
    action: doc.action,
    quantity: doc.quantity,
    previousStock: doc.previousStock,
    newStock: doc.newStock,
    reason: doc.reason,
    userId: doc.userId ? id(doc.userId) : null,
    userName: doc.userName,
    branchId: doc.branchId ?? "main",
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializePurchaseItem(
  item: PurchaseItemDoc,
): SerializedPurchaseItem {
  return {
    name: item.name,
    quantity: item.quantity,
    unitPrice: asMoney(item.unitPrice),
    subtotal: asMoney(item.subtotal),
  };
}

export function serializePurchaseBatch(
  doc: PurchaseBatchDoc,
): SerializedPurchaseBatch {
  return {
    id: id(doc._id),
    date: doc.date.toISOString(),
    items: doc.items.map(serializePurchaseItem),
    totalItems: doc.totalItems,
    totalAmount: asMoney(doc.totalAmount),
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeDelivery(doc: DeliveryDoc): SerializedDelivery {
  return {
    id: id(doc._id),
    supplierId: doc.supplier ? id(doc.supplier) : null,
    supplierName: doc.supplierName,
    deliveryCode: doc.deliveryCode ?? "",
    receiptNumber: doc.receiptNumber ?? "",
    totalBags: doc.totalBags,
    totalKilos: doc.totalKilos,
    totalPieces: doc.totalPieces,
    totalAmount: asMoney(doc.totalAmount),
    deliveryDate: doc.deliveryDate.toISOString(),
    remarks: doc.remarks ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeSliceRecord(
  doc: SliceRecordDoc,
): SerializedSliceRecord {
  return {
    id: id(doc._id),
    mainProductId: doc.mainProduct ? id(doc.mainProduct) : null,
    mainProductName: doc.mainProductName,
    slicedProductId: doc.slicedProduct ? id(doc.slicedProduct) : null,
    slicedProductName: doc.slicedProductName,
    quantityToSlice: doc.quantityToSlice,
    actualSlicedPcs: doc.actualSlicedPcs,
    standardPacking: doc.standardPacking,
    actualPacks: doc.actualPacks,
    variance: doc.variance,
    kilos: doc.kilos,
    bags: doc.bags,
    butal: doc.butal,
    slicingDate: doc.slicingDate.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeStandardPack(
  doc: StandardPackDoc,
): SerializedStandardPack {
  return {
    id: id(doc._id),
    wholeChickenId: doc.wholeChicken ? id(doc.wholeChicken) : null,
    wholeChickenName: doc.wholeChickenName,
    productId: doc.product ? id(doc.product) : null,
    productName: doc.productName,
    standardPacking: doc.standardPacking,
    standardSlice: doc.standardSlice,
    chickenSizeType: doc.chickenSizeType ?? "-",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeSaleItem(item: SaleItemDoc): SerializedSaleItem {
  return {
    productId: item.productId ? id(item.productId) : null,
    productName: item.productName,
    category: item.category ?? "",
    quantity: item.quantity,
    price: asMoney(item.price),
    lineTotal: asMoney(item.lineTotal),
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

export function serializeExpenseBodega(
  doc: ExpenseBodegaDoc,
): SerializedExpenseBodega {
  return {
    id: id(doc._id),
    name: doc.name ?? "",
    expenseDate: doc.expenseDate.toISOString(),
    amount: asMoney(doc.amount),
    remarks: doc.remarks ?? "",
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeSettings(doc: SettingsDoc): SerializedSettings {
  return {
    businessName: doc.businessName,
    address: doc.address,
    phone: doc.phone,
    currencySymbol: doc.currencySymbol,
    taxPercent: doc.taxPercent,
    lowStockDefault: doc.lowStockDefault,
    receiptFooter: doc.receiptFooter,
    paymentMethods: doc.paymentMethods,
  };
}
