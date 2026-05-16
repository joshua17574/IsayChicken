"use server";

import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import AuditLog from "@/models/AuditLog";

export type SerializedAuditLog = {
  id: string;
  action: string;
  actorEmail: string | null;
  entity: string | null;
  entityId: string | null;
  targetUserEmail: string | null;
  ip: string | null;
  metadata: Record<string, unknown>;
  ts: string;
};

export async function listAuditLogs(limit = 100): Promise<SerializedAuditLog[]> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Forbidden");
  await dbConnect();
  const docs = await AuditLog.find()
    .sort({ ts: -1, createdAt: -1 })
    .limit(Math.max(1, Math.min(500, limit)))
    .lean();
  return docs.map((doc) => ({
    id: String(doc._id),
    action: doc.action,
    actorEmail: doc.actorEmail ?? null,
    entity: doc.entity ?? (doc.targetUserId ? "user" : null),
    entityId: doc.entityId ?? doc.targetUserId ?? null,
    targetUserEmail: doc.targetUserEmail ?? null,
    ip: doc.ip ?? null,
    metadata: (doc.metadata ?? {}) as Record<string, unknown>,
    ts: (doc.ts ?? doc.createdAt ?? new Date()).toISOString(),
  }));
}
