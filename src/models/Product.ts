import { Schema, Types, model, models, type Model } from "mongoose";

export interface ProductDoc {
  _id: string;
  name: string;
  category: string;
  categoryId?: Types.ObjectId | null;
  price: number;
  cost: number;
  stock: number;
  lowStockAlert: number;
  imageUrl?: string;
  available: boolean;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<ProductDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    price: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, min: 0, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockAlert: { type: Number, required: true, min: 0, default: 10 },
    imageUrl: { type: String, default: "" },
    available: { type: Boolean, default: true },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);

// Indexes for product list/search at scale.
ProductSchema.index({ category: 1, name: 1 });
ProductSchema.index({ available: 1, category: 1, name: 1 });
ProductSchema.index({ name: "text", description: "text" }, { weights: { name: 5, description: 1 } });

const Product: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) ||
  model<ProductDoc>("Product", ProductSchema);

export default Product;
