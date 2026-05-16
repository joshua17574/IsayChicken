import { headers } from "next/headers";

import { dbConnect } from "@/lib/mongodb";
import AuditLog, { type AuditAction } from "@/models/AuditLog";

export type AuditActor = {
  id?: string | null;
  email?: string | null;
};

type AuditInput = {
  action: AuditAction;
  actor?: AuditActor | null;
  entity?: string;
  entityId?: string | null;
  targetUserId?: string | null;
  targetUserEmail?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
};

export async function logAudit({
  action,
  actor,
  entity,
  entityId,
  targetUserId,
  targetUserEmail,
  before = null,
  after = null,
  metadata = {},
}: AuditInput) {
  await dbConnect();
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    null;

  await AuditLog.create({
    action,
    actorId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    entity: entity ?? null,
    entityId: entityId ?? null,
    targetUserId: targetUserId ?? null,
    targetUserEmail: targetUserEmail ?? null,
    before,
    after,
    ip,
    metadata,
    ts: new Date(),
  });
}
