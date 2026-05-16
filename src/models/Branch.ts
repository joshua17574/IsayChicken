import { Schema, model, models, type Model } from "mongoose";

export interface BranchDoc {
  _id: string;
  branchId: string;
  name: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BranchSchema = new Schema<BranchDoc>(
  {
    branchId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const Branch: Model<BranchDoc> =
  (models.Branch as Model<BranchDoc>) || model<BranchDoc>("Branch", BranchSchema);

export default Branch;
