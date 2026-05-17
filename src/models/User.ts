import { Schema, model, models, type Model } from "mongoose";
import { ROLES, type Role } from "@/lib/constants";

export interface UserDoc {
  _id: string;
  name: string;
  username: string;
  passwordHash: string;
  role: Role;
  active: boolean;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  forcePasswordChange: boolean;
  /** @deprecated retained only so legacy rows still mark a user as locked out; new code writes `forcePasswordChange`. */
  passwordChangeRequired: boolean;
  passwordChangedAt?: Date | null;
  branchId: string;
  allowedBranchIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ROLES,
      default: "cashier",
      required: true,
    },
    active: { type: Boolean, default: true },
    failedLoginAttempts: { type: Number, default: 0, min: 0 },
    lockedUntil: { type: Date, default: null, index: true },
    forcePasswordChange: { type: Boolean, default: false },
    passwordChangeRequired: { type: Boolean, default: false },
    passwordChangedAt: { type: Date, default: null },
    branchId: { type: String, default: "main", index: true },
    allowedBranchIds: { type: [String], default: [] },
  },
  { timestamps: true },
);

UserSchema.pre("save", function syncPasswordChangeFlags(next) {
  if (this.isModified("forcePasswordChange")) {
    this.passwordChangeRequired = this.forcePasswordChange;
  } else if (this.isModified("passwordChangeRequired")) {
    this.forcePasswordChange = this.passwordChangeRequired;
  }
  next();
});

UserSchema.index({ branchId: 1, role: 1 });

const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);

export default User;
