import { Schema, Types, model, models, type Model } from "mongoose";
import { INVENTORY_ACTIONS, type InventoryAction } from "@/lib/constants";

export interface InventoryLogDoc {
  _id: string;
  productId: Types.ObjectId;
  productName: string;
  action: InventoryAction;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  userId?: Types.ObjectId | null;
  userName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryLogSchema = new Schema<InventoryLogDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true },
    action: { type: String, enum: INVENTORY_ACTIONS, required: true },
    quantity: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, default: "" },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    userName: { type: String, default: "" },
  },
  { timestamps: true },
);

// Indexes for inventory log scrolling and per-product history.
InventoryLogSchema.index({ createdAt: -1 });
InventoryLogSchema.index({ productId: 1, createdAt: -1 });

const InventoryLog: Model<InventoryLogDoc> =
  (models.InventoryLog as Model<InventoryLogDoc>) ||
  model<InventoryLogDoc>("InventoryLog", InventoryLogSchema);

export default InventoryLog;
