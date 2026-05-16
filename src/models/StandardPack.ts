import { Schema, model, models, type Model, type Types } from "mongoose";

export interface StandardPackDoc {
  _id: string;
  wholeChicken: Types.ObjectId | string | null;
  wholeChickenName: string;
  product: Types.ObjectId | string | null;
  productName: string;
  standardPacking: number;
  standardSlice: number;
  chickenSizeType: string;
  createdAt: Date;
  updatedAt: Date;
}

const StandardPackSchema = new Schema<StandardPackDoc>(
  {
    wholeChicken: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    wholeChickenName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productName: { type: String, required: true, trim: true, index: true },
    standardPacking: { type: Number, required: true, min: 0, default: 0 },
    standardSlice: { type: Number, required: true, min: 0, default: 0 },
    chickenSizeType: {
      type: String,
      required: true,
      trim: true,
      default: "-",
      index: true,
    },
  },
  { timestamps: true },
);

const StandardPack: Model<StandardPackDoc> =
  (models.StandardPack as Model<StandardPackDoc>) ||
  model<StandardPackDoc>("StandardPack", StandardPackSchema);

export default StandardPack;
