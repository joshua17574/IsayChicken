import { headers } from "next/headers";

import { dbConnect } from "@/lib/mongodb";
import { getTrustedClientIp } from "@/lib/trusted-ip";
import AuditLog, { type AuditAction } from "@/models/AuditLog";

type AuditActor = {
  id?: string | null;
  username?: string | null;
};

type AuditInput = {
  action: AuditAction;
  actor?: AuditActor | null;
  entity?: string;
  entityId?: string | null;
  targetUserId?: string | null;
  targetUsername?: string | null;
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
  targetUsername,
  before = null,
  after = null,
  metadata = {},
}: AuditInput) {
  await dbConnect();
  // Mirror login-rate-limit.ts: any caller can spoof x-forwarded-for/x-real-ip,
  // so we only honor them when TRUST_PROXY_HEADERS is explicitly enabled.
  const headerStore = await headers();
  const ip = getTrustedClientIp(headerStore);

  await AuditLog.create({
    action,
    actorId: actor?.id ?? null,
    actorUsername: actor?.username ?? null,
    entity: entity ?? null,
    entityId: entityId ?? null,
    targetUserId: targetUserId ?? null,
    targetUsername: targetUsername ?? null,
    before,
    after,
    ip,
    metadata,
    ts: new Date(),
  });
}
