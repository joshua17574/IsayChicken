"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import Sale from "@/models/Sale";

import {
  mutationErrorMessage,
  type SaleDeleteResult,
} from "@/server/sales-shared";

export async function deleteSale(id: string): Promise<SaleDeleteResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const limited = await checkRateLimit({
      key: rateLimitKey("sale.delete", user.id),
      limit: 10,
      windowMs: 60_000,
    });
    if (!limited.allowed) {
      return {
        ok: false,
        error: "Too many delete attempts. Please wait and try again.",
      };
    }
    await dbConnect();
    let deleted = false;
    await withOptionalTransaction(async (session) => {
      const sale = await Sale.findById(id).session(session);
      if (!sale) return;
      // Reverse inventory side-effects so MongoDB stays consistent with the
      // removed sale: restore product stock and log a reversal entry.
      for (const item of sale.items) {
        if (!item.productId) continue;
        const product = await Product.findById(item.productId).session(session);
        if (!product) continue;
        const previousStock = product.stock;
        product.stock = previousStock + item.quantity;
        if (product.stock > 0 && !product.available) product.available = true;
        await product.save(sessionOptions(session));
        await InventoryLog.create(
          [
            {
              productId: product._id,
              productName: product.name,
              action: "adjustment",
              quantity: item.quantity,
              previousStock,
              newStock: product.stock,
              reason: `Sale deletion (receipt ${sale.receiptNumber || id})`,
              userId: user.id || null,
              userName: user.name,
            },
          ],
          sessionOptions(session),
        );
      }
      // Reverse customer rollup so totalOrders / totalSpent reflect reality.
      if (sale.customerId) {
        await Customer.findByIdAndUpdate(
          sale.customerId,
          { $inc: { totalBodegaSales: -1, totalSpent: -sale.total } },
          sessionOptions(session),
        );
      }
      await sale.deleteOne(sessionOptions(session));
      await logAudit({
        action: "sale.delete",
        actor: user,
        entity: "sale",
        entityId: String(sale._id),
        before: {
          receiptNumber: sale.receiptNumber,
          customerName: sale.customerName,
          total: sale.total,
          itemsCount: sale.items.length,
        },
      });
      deleted = true;
    });
    if (!deleted) {
      return { ok: true };
    }
    revalidatePath("/sales");
    revalidatePath("/sales/history");
    revalidatePath("/sales/per-item");
    revalidatePath("/sales/grocery");
    revalidatePath("/inventory");
    revalidatePath("/products");
    revalidatePath("/customers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete sale") };
  }
}
