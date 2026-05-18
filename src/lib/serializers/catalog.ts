import { asMoney } from "@/lib/money";
import type { CategoryDoc } from "@/models/Category";
import type { ProductDoc } from "@/models/Product";
import type { SerializedCategory, SerializedProduct } from "@/types";

import { id } from "./common";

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
