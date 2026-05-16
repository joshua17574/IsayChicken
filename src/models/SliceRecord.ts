import { Schema, model, models, type Model, type Types } from "mongoose";

export interface SliceRecordDoc {
  _id: string;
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
  slicingDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SliceRecordSchema = new Schema<SliceRecordDoc>(
  {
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
    slicingDate: { type: Date, required: true, index: true },
  },
  { timestamps: true },
);

const SliceRecord: Model<SliceRecordDoc> =
  (models.SliceRecord as Model<SliceRecordDoc>) ||
  model<SliceRecordDoc>("SliceRecord", SliceRecordSchema);

export default SliceRecord;
