import { Schema, Types, model, models, type Model } from "mongoose";
import {
  PRODUCT_TYPES,
  PRODUCT_UNITS,
  type ProductType,
  type ProductUnit,
} from "@/lib/constants";
import { moneyField } from "@/lib/money";

export interface ProductDoc {
  _id: string;
  name: string;
  productCode: string;
  category: string;
  categoryId?: Types.ObjectId | null;
  productType: ProductType;
  unit: ProductUnit;
  isRawMaterial: boolean;
  isFinishedGood: boolean;
  price: number;
  cost: number;
  stock: number;
  lowStockAlert: number;
  imageUrl?: string;
  available: boolean;
  description?: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<ProductDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    productCode: { type: String, default: "", trim: true, index: true },
    category: { type: String, required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    productType: {
      type: String,
      enum: PRODUCT_TYPES,
      default: "finished",
      required: true,
      index: true,
    },
    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "piece",
      required: true,
    },
    isRawMaterial: { type: Boolean, default: false, index: true },
    isFinishedGood: { type: Boolean, default: true, index: true },
    price: moneyField({ required: true }),
    cost: moneyField({ required: true, default: 0 }),
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockAlert: { type: Number, required: true, min: 0, default: 10 },
    imageUrl: { type: String, default: "" },
    available: { type: Boolean, default: true },
    description: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

ProductSchema.index({ branchId: 1, category: 1, name: 1 });
ProductSchema.index({ branchId: 1, available: 1, stock: 1 });

const Product: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) ||
  model<ProductDoc>("Product", ProductSchema);

export default Product;
