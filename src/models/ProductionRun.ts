import { Schema, Types, model, models, type Model } from "mongoose";
import { PRODUCT_UNITS, type ProductUnit } from "@/lib/constants";
import { moneyField } from "@/lib/money";

// A ProductionRun is one execution of a Recipe. It records what was actually
// consumed and produced, the per-ingredient cost (snapshot at run time), and
// the resulting cost-per-output-unit. This mirrors the Excel "Cost to
// Produce" table where one column shows a single batch and the bottom rows
// show total batch cost and cost per bag.
export interface ProductionRunIngredientDoc {
  productId: Types.ObjectId | string | null;
  productName: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
  totalCost: number;
}

export interface ProductionRunDoc {
  _id: string;
  runNumber: string;
  recipeId: Types.ObjectId | string | null;
  recipeName: string;
  outputProductId: Types.ObjectId | string | null;
  outputProductName: string;
  outputUnit: ProductUnit;
  batches: number;
  yieldQuantity: number;
  ingredients: ProductionRunIngredientDoc[];
  totalCost: number;
  costPerOutputUnit: number;
  runDate: Date;
  cashierId: Types.ObjectId | null;
  cashierName: string;
  branchId: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProductionRunIngredientSchema = new Schema<ProductionRunIngredientDoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, default: "piece", required: true },
    unitCost: moneyField({ required: true, default: 0 }),
    totalCost: moneyField({ required: true, default: 0 }),
  },
  { _id: false },
);

const ProductionRunSchema = new Schema<ProductionRunDoc>(
  {
    runNumber: { type: String, default: "", trim: true, index: true },
    recipeId: { type: Schema.Types.ObjectId, ref: "Recipe", default: null },
    recipeName: { type: String, required: true, trim: true, index: true },
    outputProductId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    outputProductName: { type: String, default: "", trim: true },
    outputUnit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "bag",
      required: true,
    },
    batches: { type: Number, required: true, min: 0, default: 1 },
    yieldQuantity: { type: Number, required: true, min: 0, default: 0 },
    ingredients: { type: [ProductionRunIngredientSchema], default: [] },
    totalCost: moneyField({ required: true, default: 0 }),
    costPerOutputUnit: moneyField({ required: true, default: 0 }),
    runDate: { type: Date, required: true, index: true },
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
    notes: { type: String, default: "" },
  },
  { timestamps: true },
);

ProductionRunSchema.index({ branchId: 1, runDate: -1 });
ProductionRunSchema.index({ recipeId: 1, runDate: -1 });

const ProductionRun: Model<ProductionRunDoc> =
  (models.ProductionRun as Model<ProductionRunDoc>) ||
  model<ProductionRunDoc>("ProductionRun", ProductionRunSchema);

export default ProductionRun;
