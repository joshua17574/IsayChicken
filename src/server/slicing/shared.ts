import { Types } from "mongoose";

import Product from "@/models/Product";

export function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Resolves a product reference by either id (preferred) or trimmed name. The
 * id path is used by forms that wired up a real product picker; the name path
 * preserves legacy free-text entries for back-compat.
 */
export async function resolveProduct(input: {
  id?: string;
  name: string;
}): Promise<{ id: Types.ObjectId | null; name: string }> {
  if (input.id && Types.ObjectId.isValid(input.id)) {
    const doc = await Product.findById(input.id).lean();
    if (doc) {
      return {
        id: new Types.ObjectId(input.id),
        name: doc.name,
      };
    }
  }
  const name = input.name.trim();
  if (!name) throw new Error("Product is required");
  return { id: null, name };
}
