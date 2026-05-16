import { Schema, model, models, type Model } from "mongoose";

export interface CounterDoc {
  _id: string;
  key: string;
  value: number;
  createdAt: Date;
  updatedAt: Date;
}

const CounterSchema = new Schema<CounterDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

const Counter: Model<CounterDoc> =
  (models.Counter as Model<CounterDoc>) ||
  model<CounterDoc>("Counter", CounterSchema);

export default Counter;
