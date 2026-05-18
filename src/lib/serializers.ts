import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";
import { asMoney } from "@/lib/money";
import type { CategoryDoc } from "@/models/Category";
import type { CustomerDoc } from "@/models/Customer";
import type { InventoryLogDoc } from "@/models/InventoryLog";
import type { OrderDoc, OrderItemDoc } from "@/models/Order";
import type { DeliveryDoc, DeliveryItemDoc } from "@/models/Delivery";
import type { ProductDoc } from "@/models/Product";
import type {
  PurchaseBatchDoc,
  PurchaseItemDoc,
} from "@/models/PurchaseBatch";
import type { CustomerPaymentDoc } from "@/models/CustomerPayment";
import type { ExpenseBodegaDoc } from "@/models/ExpenseBodega";
import type {
  ProductionRunDoc,
  ProductionRunIngredientDoc,
} from "@/models/ProductionRun";
import type { RecipeDoc, RecipeIngredientDoc } from "@/models/Recipe";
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
  SerializedDeliveryItem,
  SerializedExpenseBodega,
  SerializedInventoryLog,
  SerializedOrder,
  SerializedOrderItem,
  SerializedProduct,
  SerializedProductionRun,
  SerializedProductionRunIngredient,
  SerializedPurchaseBatch,
  SerializedPurchaseItem,
  SerializedRecipe,
  SerializedRecipeIngredient,
  SerializedSale,
  SerializedSaleItem,
  SerializedSettings,
  SerializedSliceRecord,
  SerializedSliceRecordOutput,
  SerializedStandardPack,
  SerializedSupplier,
  SerializedUser,
} from "@/types";

const EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);

function normalizeExpenseCategory(value: unknown): ExpenseCategory {
  if (typeof value === "string" && EXPENSE_CATEGORY_SET.has(value)) {
    return value as ExpenseCategory;
  }
  return "Other";
}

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
    productCode: doc.productCode ?? "",
    category: doc.category,
    categoryId: doc.categoryId ? id(doc.categoryId) : null,
    productType: doc.productType ?? "finished",
    unit: doc.unit ?? "piece",
    isRawMaterial: doc.isRawMaterial ?? false,
    isFinishedGood: doc.isFinishedGood ?? true,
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

function serializePurchaseItem(
  item: PurchaseItemDoc,
): SerializedPurchaseItem {
  const orderedQuantity = item.orderedQuantity ?? item.quantity ?? 0;
  const receivedQuantity = item.receivedQuantity ?? 0;
  const unitCost = asMoney(item.unitCost ?? item.unitPrice ?? 0);
  return {
    productId: item.productId ? id(item.productId) : null,
    productCode: item.productCode ?? "",
    name: item.name,
    unit: item.unit ?? "piece",
    orderedQuantity,
    receivedQuantity,
    varianceQuantity: item.varianceQuantity ?? receivedQuantity - orderedQuantity,
    quantity: item.quantity ?? orderedQuantity,
    unitPrice: asMoney(item.unitPrice ?? 0),
    unitCost,
    subtotal: asMoney(item.subtotal ?? 0),
  };
}

export function serializePurchaseBatch(
  doc: PurchaseBatchDoc,
): SerializedPurchaseBatch {
  return {
    id: id(doc._id),
    date: doc.date.toISOString(),
    supplierId: doc.supplierId ? id(doc.supplierId) : null,
    supplierName: doc.supplierName ?? "",
    drNumber: doc.drNumber ?? "",
    status: doc.status ?? "draft",
    receivedDate: doc.receivedDate ? doc.receivedDate.toISOString() : null,
    receivedById: doc.receivedBy ? id(doc.receivedBy) : null,
    receivedByName: doc.receivedByName ?? "",
    items: doc.items.map(serializePurchaseItem),
    totalItems: doc.totalItems,
    totalAmount: asMoney(doc.totalAmount),
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function serializeDeliveryItem(item: DeliveryItemDoc): SerializedDeliveryItem {
  const orderedQuantity = item.orderedQuantity ?? 0;
  const receivedQuantity = item.receivedQuantity ?? 0;
  return {
    productId: item.productId ? id(item.productId) : null,
    productCode: item.productCode ?? "",
    name: item.name ?? "",
    unit: item.unit ?? "piece",
    orderedQuantity,
    receivedQuantity,
    varianceQuantity: item.varianceQuantity ?? receivedQuantity - orderedQuantity,
    unitCost: asMoney(item.unitCost ?? 0),
    subtotal: asMoney(item.subtotal ?? 0),
  };
}

export function serializeDelivery(doc: DeliveryDoc): SerializedDelivery {
  return {
    id: id(doc._id),
    supplierId: doc.supplier ? id(doc.supplier) : null,
    supplierName: doc.supplierName,
    deliveryCode: doc.deliveryCode ?? "",
    receiptNumber: doc.receiptNumber ?? "",
    drNumber: doc.drNumber ?? "",
    status: doc.status ?? "draft",
    receivedDate: doc.receivedDate ? doc.receivedDate.toISOString() : null,
    receivedById: doc.receivedBy ? id(doc.receivedBy) : null,
    receivedByName: doc.receivedByName ?? "",
    items: (doc.items ?? []).map(serializeDeliveryItem),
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
  const outputs: SerializedSliceRecordOutput[] = (doc.outputs ?? []).map(
    (output) => ({
      productId: output.productId ? id(output.productId) : null,
      productName: output.productName,
      quantityProduced: output.quantityProduced ?? 0,
      unit: output.unit ?? "piece",
      costPerUnit: asMoney(output.costPerUnit ?? 0),
    }),
  );
  return {
    id: id(doc._id),
    productionNumber: doc.productionNumber ?? "",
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
    rawUnitCost: asMoney(doc.rawUnitCost ?? 0),
    rawTotalCost: asMoney(doc.rawTotalCost ?? 0),
    marinadeCost: asMoney(doc.marinadeCost ?? 0),
    packagingCost: asMoney(doc.packagingCost ?? 0),
    laborCost: asMoney(doc.laborCost ?? 0),
    otherCost: asMoney(doc.otherCost ?? 0),
    totalProductionCost: asMoney(doc.totalProductionCost ?? 0),
    costPerUnit: asMoney(doc.costPerUnit ?? 0),
    outputs,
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

function serializeRecipeIngredient(
  ingredient: RecipeIngredientDoc,
): SerializedRecipeIngredient {
  return {
    productId: ingredient.productId ? id(ingredient.productId) : null,
    productName: ingredient.productName,
    quantity: ingredient.quantity ?? 0,
    unit: ingredient.unit ?? "piece",
  };
}

export function serializeRecipe(
  doc: RecipeDoc,
  costMap?: Map<string, number>,
): SerializedRecipe {
  const ingredients = (doc.ingredients ?? []).map(serializeRecipeIngredient);
  let totalBatchCost = 0;
  if (costMap) {
    for (const ingredient of ingredients) {
      if (!ingredient.productId) continue;
      const unitCost = costMap.get(ingredient.productId) ?? 0;
      totalBatchCost += unitCost * (ingredient.quantity ?? 0);
    }
  }
  const yieldQuantity = doc.batchYield ?? 0;
  const costPerOutputUnit =
    yieldQuantity > 0 ? totalBatchCost / yieldQuantity : 0;
  return {
    id: id(doc._id),
    name: doc.name,
    description: doc.description ?? "",
    outputProductId: doc.outputProductId ? id(doc.outputProductId) : null,
    outputProductName: doc.outputProductName ?? "",
    outputUnit: doc.outputUnit ?? "bag",
    batchYield: yieldQuantity,
    ingredients,
    active: doc.active ?? true,
    branchId: doc.branchId ?? "main",
    totalBatchCost: asMoney(Math.round(totalBatchCost)),
    costPerOutputUnit: asMoney(Math.round(costPerOutputUnit)),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function serializeProductionRunIngredient(
  ingredient: ProductionRunIngredientDoc,
): SerializedProductionRunIngredient {
  return {
    productId: ingredient.productId ? id(ingredient.productId) : null,
    productName: ingredient.productName,
    quantity: ingredient.quantity ?? 0,
    unit: ingredient.unit ?? "piece",
    unitCost: asMoney(ingredient.unitCost ?? 0),
    totalCost: asMoney(ingredient.totalCost ?? 0),
  };
}

export function serializeProductionRun(
  doc: ProductionRunDoc,
): SerializedProductionRun {
  return {
    id: id(doc._id),
    runNumber: doc.runNumber ?? "",
    recipeId: doc.recipeId ? id(doc.recipeId) : null,
    recipeName: doc.recipeName,
    outputProductId: doc.outputProductId ? id(doc.outputProductId) : null,
    outputProductName: doc.outputProductName ?? "",
    outputUnit: doc.outputUnit ?? "bag",
    batches: doc.batches ?? 1,
    yieldQuantity: doc.yieldQuantity ?? 0,
    ingredients: (doc.ingredients ?? []).map(serializeProductionRunIngredient),
    totalCost: asMoney(doc.totalCost ?? 0),
    costPerOutputUnit: asMoney(doc.costPerOutputUnit ?? 0),
    runDate: doc.runDate.toISOString(),
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    branchId: doc.branchId ?? "main",
    notes: doc.notes ?? "",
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
