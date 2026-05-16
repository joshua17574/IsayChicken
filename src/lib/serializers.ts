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
import type { SettingsDoc } from "@/models/Settings";
import type { SupplierDoc } from "@/models/Supplier";
import type { UserDoc } from "@/models/User";
import type {
  SerializedCategory,
  SerializedCustomer,
  SerializedDelivery,
  SerializedInventoryLog,
  SerializedOrder,
  SerializedOrderItem,
  SerializedProduct,
  SerializedPurchaseBatch,
  SerializedPurchaseItem,
  SerializedSettings,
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
    email: doc.email,
    role: doc.role,
    active: doc.active,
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
    price: doc.price,
    cost: doc.cost,
    stock: doc.stock,
    lowStockAlert: doc.lowStockAlert,
    imageUrl: doc.imageUrl ?? "",
    available: doc.available,
    description: doc.description ?? "",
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
    totalSpent: doc.totalSpent,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeOrderItem(item: OrderItemDoc): SerializedOrderItem {
  return {
    productId: id(item.productId),
    name: item.name,
    price: item.price,
    cost: item.cost,
    quantity: item.quantity,
    note: item.note,
    discount: item.discount,
    subtotal: item.subtotal,
  };
}

export function serializeOrder(doc: OrderDoc): SerializedOrder {
  return {
    id: id(doc._id),
    orderNumber: doc.orderNumber,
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
      amount: p.amount,
    })),
    amountReceived: doc.amountReceived,
    change: doc.change,
    subtotal: doc.subtotal,
    discount: doc.discount,
    tax: doc.tax,
    taxPercent: doc.taxPercent,
    total: doc.total,
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName,
    notes: doc.notes,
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
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializePurchaseItem(
  item: PurchaseItemDoc,
): SerializedPurchaseItem {
  return {
    name: item.name,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    subtotal: item.subtotal,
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
    totalAmount: doc.totalAmount,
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
    totalAmount: doc.totalAmount,
    deliveryDate: doc.deliveryDate.toISOString(),
    remarks: doc.remarks ?? "",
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
