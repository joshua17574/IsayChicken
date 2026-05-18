import { add, asMoney, mul, sub } from "@/lib/money";

export type SaleItemInput = {
  productId?: string;
  productName: string;
  category?: string;
  quantity: number;
  price: number;
  lineTotal: number;
  remarks?: string;
};

export type TrustedSaleProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  available: boolean;
};

export type TrustedSaleItem = {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  price: number;
  cost: number;
  lineTotal: number;
  lineCost: number;
  remarks: string;
};

export type TrustedSaleTotals = {
  items: TrustedSaleItem[];
  subtotal: number;
  discount: number;
  total: number;
};

export function buildTrustedSaleTotals({
  items,
  products,
  discount,
}: {
  items: SaleItemInput[];
  products: TrustedSaleProduct[];
  discount: number;
}): TrustedSaleTotals {
  const productsById = new Map(products.map((product) => [product.id, product]));

  const trustedItems = items.map((item) => {
    if (!item.productId) throw new Error("Product is required");
    const product = productsById.get(item.productId);
    if (!product) throw new Error("Product not found");
    if (!product.available) throw new Error(`${product.name} is unavailable`);

    const quantity = Math.floor(Number(item.quantity) || 0);
    if (quantity <= 0) throw new Error(`${product.name} quantity must be greater than zero`);
    if (product.stock < quantity) {
      throw new Error(`${product.name} has insufficient stock`);
    }

    const cost = asMoney(product.cost ?? 0);
    return {
      productId: product.id,
      productName: product.name,
      category: product.category,
      quantity,
      price: asMoney(product.price),
      cost,
      lineTotal: mul(product.price, quantity),
      lineCost: mul(cost, quantity),
      remarks: item.remarks ?? "",
    };
  });

  const subtotal = add(...trustedItems.map((item) => item.lineTotal));
  const safeDiscount = asMoney(discount);
  if (safeDiscount > subtotal) throw new Error("Sale discount exceeds subtotal");

  return {
    items: trustedItems,
    subtotal,
    discount: safeDiscount,
    total: sub(subtotal, safeDiscount),
  };
}
