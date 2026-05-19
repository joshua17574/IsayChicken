import { Schema, model, models, type Model } from "mongoose";

export type AuditAction =
  | "user.create"
  | "user.update"
  | "user.activate"
  | "user.deactivate"
  | "user.delete"
  | "user.password_reset"
  | "user.password_change"
  | "settings.update"
  | "inventory.adjust"
  | "inventory.stock_in"
  | "product.create"
  | "product.update"
  | "product.delete"
  | "order.create"
  | "order.status_update"
  | "order.payment_update"
  | "order.refund"
  | "payment.webhook_received"
  | "sale.delete";

export interface AuditLogDoc {
  _id: string;
  action: AuditAction;
  actorId?: string | null;
  actorUsername?: string | null;
  entity?: string | null;
  entityId?: string | null;
  targetUserId?: string | null;
  targetUsername?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
  metadata: Record<string, unknown>;
  ts: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    action: { type: String, required: true, index: true },
    actorId: { type: String, default: null, index: true },
    actorUsername: { type: String, default: null },
    entity: { type: String, default: null, index: true },
    entityId: { type: String, default: null, index: true },
    targetUserId: { type: String, default: null, index: true },
    targetUsername: { type: String, default: null },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    ip: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    ts: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

AuditLogSchema.index({ action: 1, ts: -1 });
AuditLogSchema.index({ entity: 1, entityId: 1, ts: -1 });

const AuditLog: Model<AuditLogDoc> =
  (models.AuditLog as Model<AuditLogDoc>) ||
  model<AuditLogDoc>("AuditLog", AuditLogSchema);

export default AuditLog;
