import { asMoney } from "@/lib/money";
import type { DeliveryDoc, DeliveryItemDoc } from "@/models/Delivery";
import type { InventoryLogDoc } from "@/models/InventoryLog";
import type {
  PurchaseBatchDoc,
  PurchaseItemDoc,
} from "@/models/PurchaseBatch";
import type { SliceRecordDoc } from "@/models/SliceRecord";
import type { StandardPackDoc } from "@/models/StandardPack";
import type {
  SerializedDelivery,
  SerializedDeliveryItem,
  SerializedInventoryLog,
  SerializedPurchaseBatch,
  SerializedPurchaseItem,
  SerializedSliceRecord,
  SerializedSliceRecordOutput,
  SerializedStandardPack,
} from "@/types";

import { id } from "./common";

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
    destination: item.destination ?? "bodega",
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
    deliveryCode: doc.deliveryCode ?? "",
    receiptNumber: doc.receiptNumber ?? "",
    status: doc.status ?? "draft",
    receivedDate: doc.receivedDate ? doc.receivedDate.toISOString() : null,
    receivedById: doc.receivedBy ? id(doc.receivedBy) : null,
    receivedByName: doc.receivedByName ?? "",
    items: doc.items.map(serializePurchaseItem),
    totalItems: doc.totalItems,
    totalBags: doc.totalBags ?? 0,
    totalKilos: doc.totalKilos ?? 0,
    totalPieces: doc.totalPieces ?? 0,
    totalAmount: asMoney(doc.totalAmount),
    notes: doc.notes ?? "",
    remarks: doc.remarks ?? "",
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
    slicer: doc.slicer ?? "",
    packer: doc.packer ?? "",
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
