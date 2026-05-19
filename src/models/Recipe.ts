import { Schema, Types, model, models, type Model } from "mongoose";
import { PRODUCT_UNITS, type ProductUnit } from "@/lib/constants";
import { moneyField } from "@/lib/money";

// A Recipe captures the Excel "Cost to Produce" sheet: a fixed list of raw
// ingredients (e.g. sugar, salt, ajiso pepper, coke, magic sarap) that produce
// a known number of finished/intermediate units (e.g. 16 bags of Lechon
// Marinade). The cost-per-batch and cost-per-output-unit are recomputed from
// the current ingredient costs each time a ProductionRun is recorded against
// the recipe -- so prices stay live without having to edit the recipe itself.
export interface RecipeIngredientDoc {
  productId: Types.ObjectId | string | null;
  productName: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
}

export interface RecipeDoc {
  _id: string;
  name: string;
  description: string;
  // The product that this recipe produces (intermediate or finished good).
  // Recording a production run consumes the ingredients and increases this
  // product's stock by `batchYield` (or by the actualYield captured on the
  // run).
  outputProductId: Types.ObjectId | string | null;
  outputProductName: string;
  outputUnit: ProductUnit;
  batchYield: number;
  ingredients: RecipeIngredientDoc[];
  active: boolean;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const RecipeIngredientSchema = new Schema<RecipeIngredientDoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, default: "piece", required: true },
    unitCost: moneyField({ required: false, default: 0 }),
  },
  { _id: false },
);

const RecipeSchema = new Schema<RecipeDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: "" },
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
    batchYield: { type: Number, required: true, min: 0, default: 1 },
    ingredients: { type: [RecipeIngredientSchema], default: [] },
    active: { type: Boolean, default: true, index: true },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

RecipeSchema.index({ branchId: 1, active: 1, name: 1 });

const Recipe: Model<RecipeDoc> =
  (models.Recipe as Model<RecipeDoc>) ||
  model<RecipeDoc>("Recipe", RecipeSchema);

export default Recipe;
