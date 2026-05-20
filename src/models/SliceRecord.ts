import { Schema, model, models, type Model, type Types } from "mongoose";
import { PRODUCT_UNITS, type ProductUnit } from "@/lib/constants";
import { moneyField } from "@/lib/money";

export interface SliceRecordOutputDoc {
  productId: Types.ObjectId | string | null;
  productName: string;
  quantityProduced: number;
  unit: ProductUnit;
  costPerUnit: number;
}

export interface SliceRecordDoc {
  _id: string;
  productionNumber: string;
  mainProduct: Types.ObjectId | string | null;
  mainProductName: string;
  slicedProduct: Types.ObjectId | string | null;
  slicedProductName: string;
  quantityToSlice: number;
  actualSlicedPcs: number;
  standardPacking: number;
  actualPacks: number;
  variance: number;
  kilos: number;
  bags: number;
  butal: number;
  rawUnitCost: number;
  rawTotalCost: number;
  marinadeCost: number;
  packagingCost: number;
  laborCost: number;
  otherCost: number;
  totalProductionCost: number;
  costPerUnit: number;
  outputs: SliceRecordOutputDoc[];
  slicingDate: Date;
  slicer: string;
  packer: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const SliceRecordOutputSchema = new Schema<SliceRecordOutputDoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productName: { type: String, required: true, trim: true },
    quantityProduced: { type: Number, required: true, min: 0, default: 0 },
    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "piece",
      required: true,
    },
    costPerUnit: moneyField({ required: true, default: 0 }),
  },
  { _id: false },
);

const SliceRecordSchema = new Schema<SliceRecordDoc>(
  {
    productionNumber: { type: String, default: "", trim: true, index: true },
    mainProduct: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    mainProductName: { type: String, required: true, trim: true, index: true },
    slicedProduct: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
      index: true,
    },
    slicedProductName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    quantityToSlice: { type: Number, required: true, min: 0, default: 0 },
    actualSlicedPcs: { type: Number, required: true, min: 0, default: 0 },
    standardPacking: { type: Number, required: true, min: 0, default: 0 },
    actualPacks: { type: Number, required: true, min: 0, default: 0 },
    variance: { type: Number, required: true, default: 0 },
    kilos: { type: Number, required: true, min: 0, default: 0 },
    bags: { type: Number, required: true, min: 0, default: 0 },
    butal: { type: Number, required: true, min: 0, default: 0 },
    rawUnitCost: moneyField({ required: true, default: 0 }),
    rawTotalCost: moneyField({ required: true, default: 0 }),
    marinadeCost: moneyField({ required: true, default: 0 }),
    packagingCost: moneyField({ required: true, default: 0 }),
    laborCost: moneyField({ required: true, default: 0 }),
    otherCost: moneyField({ required: true, default: 0 }),
    totalProductionCost: moneyField({ required: true, default: 0 }),
    costPerUnit: moneyField({ required: true, default: 0 }),
    outputs: { type: [SliceRecordOutputSchema], default: [] },
    slicingDate: { type: Date, required: true, index: true },
    slicer: { type: String, default: "", trim: true },
    packer: { type: String, default: "", trim: true },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

const SliceRecord: Model<SliceRecordDoc> =
  (models.SliceRecord as Model<SliceRecordDoc>) ||
  model<SliceRecordDoc>("SliceRecord", SliceRecordSchema);

export default SliceRecord;
