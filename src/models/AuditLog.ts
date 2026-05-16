import { Schema, model, models, type Model } from "mongoose";

export type AuditAction =
  | "user.create"
  | "user.update"
  | "user.activate"
  | "user.deactivate"
  | "user.password_reset"
  | "user.password_change";

export interface AuditLogDoc {
  _id: string;
  action: AuditAction;
  actorId?: string | null;
  actorEmail?: string | null;
  targetUserId?: string | null;
  targetUserEmail?: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    action: { type: String, required: true, index: true },
    actorId: { type: String, default: null, index: true },
    actorEmail: { type: String, default: null },
    targetUserId: { type: String, default: null, index: true },
    targetUserEmail: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

const AuditLog: Model<AuditLogDoc> =
  (models.AuditLog as Model<AuditLogDoc>) || model<AuditLogDoc>("AuditLog", AuditLogSchema);

export default AuditLog;
